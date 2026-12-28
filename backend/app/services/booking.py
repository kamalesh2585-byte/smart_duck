from datetime import UTC, datetime

from sqlalchemy import Select, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.db_utils import commit
from app.core.enums import (
    ActiveBookingStatuses,
    ActiveQueueStatuses,
    BookingStatus,
    OperationStatus,
    OperationType,
    UserRole,
)
from app.core.errors import APIError
from app.core.security import generate_booking_reference, generate_qr_token, hash_qr_token
from app.models import (
    Booking,
    Operation,
    QueueEntry,
    TimeSlot,
    Truck,
    User,
    Warehouse,
)
from app.schemas.bookings import BookingCreate, BookingOut
from app.services.audit import log_audit
from app.services.dock_allocation import get_active_assignment, release_assignment
from app.services.notifications import notify
from app.services.slots import validate_slot_bookable
from app.services.wait_time import recalculate_estimates
from app.websocket.events import queue_event


def _generate_unique_reference(db: Session, slot_date: str) -> str:
    for _ in range(10):
        reference = generate_booking_reference(slot_date)
        if db.scalar(select(Booking.id).where(Booking.reference == reference)) is None:
            return reference
    raise APIError(500, "reference_generation_failed", "Unable to generate a unique booking reference")


def create_booking(db: Session, driver: User, payload: BookingCreate) -> Booking:
    warehouse = db.get(Warehouse, payload.warehouse_id)
    if warehouse is None or not warehouse.is_active:
        raise APIError(404, "warehouse_not_found", "Warehouse is unavailable")

    # Lock the truck first, then the slot: consistent lock ordering prevents deadlocks
    # and serialises concurrent booking attempts for the same truck.
    truck = db.scalar(select(Truck).where(Truck.id == payload.truck_id).with_for_update())
    if truck is None or truck.driver_id != driver.id or not truck.is_active:
        raise APIError(404, "truck_not_found", "Registered truck not found for this driver")

    slot = db.scalar(select(TimeSlot).where(TimeSlot.id == payload.time_slot_id).with_for_update())
    if slot is None:
        raise APIError(404, "slot_not_found", "Time slot not found")
    validate_slot_bookable(db, warehouse, slot)

    # Prevent conflicting active bookings for the same truck in overlapping time slots.
    conflicting_slot = db.scalar(
        select(TimeSlot)
        .join(Booking, Booking.time_slot_id == TimeSlot.id)
        .where(
            Booking.truck_id == truck.id,
            Booking.status.in_(ActiveBookingStatuses.VALUES),
            TimeSlot.slot_date == slot.slot_date,
            TimeSlot.start_time < slot.end_time,
            TimeSlot.end_time > slot.start_time,
        )
        .limit(1)
    )
    if conflicting_slot is not None:
        raise APIError(409, "truck_already_booked", "This truck already has an active booking for that time")

    if slot.booked_count >= slot.capacity:
        raise APIError(409, "slot_full", "This time slot is fully booked")

    qr_token = generate_qr_token()
    booking = Booking(
        reference=_generate_unique_reference(db, slot.slot_date.isoformat()),
        driver_id=driver.id,
        truck_id=truck.id,
        warehouse_id=warehouse.id,
        time_slot_id=slot.id,
        operation_type=payload.operation_type.value,
        goods_description=payload.goods_description.strip(),
        status=BookingStatus.CONFIRMED.value,
        priority=0,
        qr_token=qr_token,
        qr_token_hash=hash_qr_token(qr_token),
        notes=payload.notes,
    )
    slot.booked_count += 1
    db.add(booking)
    db.flush()

    notify(
        db,
        user_ids=[driver.id],
        type="booking_confirmed",
        title="Booking confirmed",
        message=f"Booking {booking.reference} is confirmed for {slot.slot_date} at {slot.start_time.strftime('%H:%M')}.",
        payload={"booking_id": booking.id, "reference": booking.reference},
    )
    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="booking_created",
        title="New booking",
        message=f"Booking {booking.reference} ({truck.registration_number}) confirmed for {slot.slot_date}.",
        payload={"booking_id": booking.id, "reference": booking.reference, "warehouse_id": warehouse.id},
    )
    log_audit(
        db,
        actor_id=driver.id,
        action="booking.created",
        entity_type="booking",
        entity_id=booking.id,
        details={"reference": booking.reference, "truck_id": truck.id, "slot_id": slot.id},
    )
    commit(db)
    queue_event(db, "booking:updated", {"warehouse_id": warehouse.id, "booking_id": booking.id})
    return booking


def cancel_booking(
    db: Session,
    booking: Booking,
    *,
    actor: User,
    reason: str | None = None,
) -> Booking:
    locked = db.scalar(
        select(Booking)
        .where(Booking.id == booking.id)
        .with_for_update()
        .options(
            selectinload(Booking.driver),
            selectinload(Booking.truck),
            selectinload(Booking.warehouse),
            selectinload(Booking.time_slot),
        )
    )
    if locked is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    booking = locked
    if actor.role == UserRole.DRIVER.value and booking.driver_id != actor.id:
        raise APIError(403, "forbidden", "You can only cancel your own bookings")
    if booking.status in ActiveBookingStatuses.TERMINAL:
        raise APIError(409, "booking_not_cancellable", "This booking can no longer be cancelled")
    if actor.role == UserRole.DRIVER.value and booking.status in (
        BookingStatus.IN_PROGRESS.value,
        BookingStatus.DOCK_ASSIGNED.value,
    ):
        raise APIError(409, "booking_not_cancellable", "Drivers cannot cancel once a dock is assigned")

    slot = db.scalar(select(TimeSlot).where(TimeSlot.id == booking.time_slot_id).with_for_update())
    if slot is not None and slot.booked_count > 0:
        slot.booked_count -= 1

    assignment = get_active_assignment(db, booking.id)
    if assignment is not None:
        release_assignment(db, assignment)
    operation = db.scalar(select(Operation).where(Operation.booking_id == booking.id))
    if operation is not None and operation.status == OperationStatus.NOT_STARTED.value:
        db.delete(operation)
    entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
    if entry is not None:
        db.delete(entry)

    booking.status = BookingStatus.CANCELLED.value
    booking.cancelled_at = datetime.now(UTC)
    booking.cancellation_reason = reason
    booking.qr_token = None
    booking.qr_token_hash = None
    db.flush()

    recalculate_estimates(db, booking.warehouse_id)
    commit(db)

    notify(
        db,
        user_ids=[booking.driver_id],
        type="booking_cancelled",
        title="Booking cancelled",
        message=f"Booking {booking.reference} was cancelled. Slot capacity has been released.",
        payload={"booking_id": booking.id, "reference": booking.reference},
    )
    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="booking_cancelled",
        title="Booking cancelled",
        message=f"Booking {booking.reference} was cancelled by {actor.full_name}.",
        payload={"booking_id": booking.id, "reference": booking.reference, "warehouse_id": booking.warehouse_id},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="booking.cancelled",
        entity_type="booking",
        entity_id=booking.id,
        details={"reason": reason, "reference": booking.reference},
    )
    commit(db)
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    queue_event(db, "dock:updated", {"warehouse_id": booking.warehouse_id})
    return booking


def load_booking(db: Session, booking_id: int) -> Booking:
    booking = db.scalar(
        select(Booking)
        .where(Booking.id == booking_id)
        .options(
            selectinload(Booking.driver),
            selectinload(Booking.truck),
            selectinload(Booking.warehouse),
            selectinload(Booking.time_slot),
        )
    )
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    return booking


def build_booking_out(
    db: Session,
    booking: Booking,
    queue_info: dict[int, tuple[int, int | None]] | None = None,
) -> BookingOut:
    if booking.driver is None:
        booking = load_booking(db, booking.id)
    assignment = get_active_assignment(db, booking.id)
    dock_number = None
    dock_id = None
    if assignment is not None:
        from app.models import Dock

        dock_obj = db.get(Dock, assignment.dock_id)
        dock_number = dock_obj.dock_number if dock_obj else None
        dock_id = assignment.dock_id
    position, estimated_wait = None, None
    if queue_info is not None and booking.id in queue_info:
        position, estimated_wait = queue_info[booking.id]
    return BookingOut(
        id=booking.id,
        reference=booking.reference,
        driver_id=booking.driver_id,
        driver_name=booking.driver.full_name,
        driver_email=booking.driver.email,
        truck_id=booking.truck_id,
        truck_registration=booking.truck.registration_number,
        truck_type=booking.truck.truck_type,
        truck_capacity_kg=booking.truck.capacity_kg,
        warehouse_id=booking.warehouse_id,
        warehouse_name=booking.warehouse.name,
        time_slot_id=booking.time_slot_id,
        slot_date=booking.time_slot.slot_date,
        slot_start_time=booking.time_slot.start_time,
        slot_end_time=booking.time_slot.end_time,
        operation_type=OperationType(booking.operation_type),
        goods_description=booking.goods_description,
        status=BookingStatus(booking.status),
        priority=booking.priority,
        has_qr=booking.qr_token is not None,
        checked_in_at=booking.checked_in_at,
        completed_at=booking.completed_at,
        cancelled_at=booking.cancelled_at,
        cancellation_reason=booking.cancellation_reason,
        notes=booking.notes,
        dock_number=dock_number,
        dock_id=dock_id,
        queue_position=position,
        estimated_wait_minutes=estimated_wait,
        created_at=booking.created_at,
        updated_at=booking.updated_at,
    )


def get_queue_info_map(db: Session, warehouse_id: int | None = None) -> dict[int, tuple[int, int | None]]:
    stmt = (
        select(QueueEntry)
        .where(QueueEntry.status.in_(ActiveQueueStatuses.VALUES))
        .order_by(QueueEntry.priority.desc(), QueueEntry.joined_at.asc(), QueueEntry.id.asc())
    )
    if warehouse_id is not None:
        stmt = stmt.where(QueueEntry.warehouse_id == warehouse_id)
    entries = db.scalars(stmt).all()
    return {
        entry.booking_id: (idx, entry.estimated_wait_minutes)
        for idx, entry in enumerate(entries, start=1)
    }


def query_bookings(
    db: Session,
    *,
    driver_id: int | None = None,
    warehouse_id: int | None = None,
    status: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    search: str | None = None,
) -> Select[Booking]:
    stmt = (
        select(Booking)
        .join(Truck, Truck.id == Booking.truck_id)
        .join(User, User.id == Booking.driver_id)
        .options(
            selectinload(Booking.driver),
            selectinload(Booking.truck),
            selectinload(Booking.warehouse),
            selectinload(Booking.time_slot),
        )
    )
    if driver_id is not None:
        stmt = stmt.where(Booking.driver_id == driver_id)
    if warehouse_id is not None:
        stmt = stmt.where(Booking.warehouse_id == warehouse_id)
    if status:
        stmt = stmt.where(Booking.status == status)
    if date_from:
        stmt = stmt.where(Booking.created_at >= date_from)
    if date_to:
        stmt = stmt.where(Booking.created_at <= date_to)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Booking.reference.ilike(pattern),
                Truck.registration_number.ilike(pattern),
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    return stmt.order_by(Booking.created_at.desc(), Booking.id.desc())
