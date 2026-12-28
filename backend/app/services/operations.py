from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db_utils import commit
from app.core.enums import (
    ActiveBookingStatuses,
    BookingStatus,
    DockStatus,
    OperationStatus,
    OperationType,
    QueueStatus,
    UserRole,
)
from app.core.errors import APIError
from app.core.timezone import booking_day_bounds_utc
from app.models import Booking, Dock, DockAssignment, Operation, QueueEntry, TimeSlot, User
from app.services.audit import log_audit
from app.services.booking import load_booking
from app.services.dock_allocation import assign_best_dock, get_active_assignment, release_assignment
from app.services.notifications import notify
from app.services.queue import active_queue_statement, enter_queue, remove_from_queue
from app.services.wait_time import recalculate_estimates
from app.websocket.events import queue_event


def _check_staff_actor(actor: User) -> None:
    if actor.role not in (UserRole.STAFF.value, UserRole.ADMIN.value):
        raise APIError(403, "forbidden", "Only warehouse staff or administrators can perform this action")


def check_in_booking(db: Session, booking_id: int, actor: User) -> Booking:
    _check_staff_actor(actor)
    booking = db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    if booking.checked_in_at is not None or booking.status in (
        BookingStatus.CHECKED_IN.value,
        BookingStatus.WAITING.value,
        BookingStatus.DOCK_ASSIGNED.value,
        BookingStatus.IN_PROGRESS.value,
        BookingStatus.COMPLETED.value,
    ):
        raise APIError(409, "duplicate_check_in", "This booking has already been checked in")
    if booking.status not in (BookingStatus.CONFIRMED.value, BookingStatus.ARRIVED.value):
        raise APIError(409, "check_in_not_allowed", f"Cannot check in a booking with status {booking.status}")

    now = datetime.now(UTC)
    earliest, latest = booking_day_bounds_utc(booking.time_slot.slot_date, booking.warehouse.timezone)
    if not earliest <= now < latest:
        raise APIError(409, "wrong_check_in_date", "Check-in is allowed only on the booked warehouse date")
    booking.checked_in_at = now
    booking.status = BookingStatus.CHECKED_IN.value
    enter_queue(db, booking)
    db.flush()

    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="truck_checked_in",
        title="Truck checked in",
        message=f"Booking {booking.reference} ({booking.truck.registration_number}) checked in.",
        payload={"booking_id": booking.id, "warehouse_id": booking.warehouse_id},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="booking.checked_in",
        entity_type="booking",
        entity_id=booking.id,
        details={"reference": booking.reference},
    )
    commit(db)
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})

    # Automatically allocate a compatible dock if one is free.
    assign_best_dock(db, load_booking(db, booking.id), actor_id=actor.id)
    return load_booking(db, booking.id)


def assign_dock_manually(
    db: Session,
    booking_id: int,
    dock_id: int,
    actor: User,
    reason: str | None = None,
) -> DockAssignment:
    _check_staff_actor(actor)
    booking = load_booking(db, booking_id)
    if booking.status not in (
        BookingStatus.CHECKED_IN.value,
        BookingStatus.WAITING.value,
        BookingStatus.DOCK_ASSIGNED.value,
    ):
        raise APIError(409, "assignment_not_allowed", "Only checked-in or waiting trucks can be assigned a dock")
    assignment = assign_best_dock(
        db,
        booking,
        actor_id=actor.id,
        override=True,
        dock_id=dock_id,
        reason=reason,
    )
    if assignment is None:
        raise APIError(409, "dock_unavailable", "Selected dock is unavailable")
    return assignment


def start_operation(db: Session, booking_id: int, actor: User, notes: str | None = None) -> Operation:
    _check_staff_actor(actor)
    booking = db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    assignment = get_active_assignment(db, booking.id)
    if assignment is None:
        raise APIError(409, "no_dock_assignment", "Assign a dock before starting the operation")
    operation = db.scalar(select(Operation).where(Operation.booking_id == booking.id))
    if operation is None:
        operation = Operation(
            booking_id=booking.id,
            dock_assignment_id=assignment.id,
            warehouse_id=booking.warehouse_id,
            operation_type=booking.operation_type,
        )
        db.add(operation)
    if operation.status == OperationStatus.COMPLETED.value:
        raise APIError(409, "operation_already_completed", "Operation is already completed")
    if operation.status == OperationStatus.IN_PROGRESS.value:
        return operation

    now = datetime.now(UTC)
    operation.status = OperationStatus.IN_PROGRESS.value
    operation.started_at = now
    operation.notes = notes or operation.notes
    operation.started_by_id = actor.id
    booking.status = BookingStatus.IN_PROGRESS.value

    dock = db.get(Dock, assignment.dock_id)
    if dock is not None:
        dock.status = DockStatus.OCCUPIED.value

    entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
    if entry is not None:
        entry.status = (
            QueueStatus.LOADING.value
            if booking.operation_type == OperationType.LOADING.value
            else QueueStatus.UNLOADING.value
        )
    recalculate_estimates(db, booking.warehouse_id)
    commit(db)

    notify(
        db,
        user_ids=[booking.driver_id],
        type="operation_started",
        title="Loading started" if booking.operation_type == OperationType.LOADING.value else "Unloading started",
        message=f"Your {booking.operation_type} at dock {dock.dock_number if dock else ''} has started.",
        payload={"booking_id": booking.id, "dock_number": dock.dock_number if dock else None},
    )
    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="operation_started",
        title="Operation started",
        message=f"Booking {booking.reference} started {booking.operation_type} at dock {dock.dock_number if dock else ''}.",
        payload={"booking_id": booking.id, "warehouse_id": booking.warehouse_id},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="operation.started",
        entity_type="operation",
        entity_id=operation.id,
        details={"booking_id": booking.id, "dock_id": assignment.dock_id},
    )
    commit(db)
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    queue_event(db, "dock:updated", {"warehouse_id": booking.warehouse_id, "dock_id": assignment.dock_id})
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    return operation


def complete_operation(
    db: Session,
    booking_id: int,
    actor: User,
    *,
    notes: str | None = None,
    duration_minutes: int | None = None,
) -> Operation:
    _check_staff_actor(actor)
    booking = db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    operation = db.scalar(select(Operation).where(Operation.booking_id == booking.id))
    if operation is None or operation.status != OperationStatus.IN_PROGRESS.value:
        raise APIError(409, "operation_not_active", "Operation must be started before it can be completed")

    now = datetime.now(UTC)
    computed = max(1, int(round((now - (operation.started_at or now)).total_seconds() / 60)))
    operation.status = OperationStatus.COMPLETED.value
    operation.completed_at = now
    operation.completed_by_id = actor.id
    operation.duration_minutes = duration_minutes if duration_minutes is not None else computed
    if notes:
        operation.notes = notes
    booking.status = BookingStatus.COMPLETED.value
    booking.completed_at = now

    assignment = get_active_assignment(db, booking.id)
    if assignment is not None:
        release_assignment(db, assignment)
    remove_from_queue(db, booking.id, booking.warehouse_id)
    commit(db)

    notify(
        db,
        user_ids=[booking.driver_id],
        type="operation_completed",
        title="Operation completed",
        message=f"Booking {booking.reference} is complete. Safe to depart.",
        payload={"booking_id": booking.id},
    )
    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="operation_completed",
        title="Operation completed",
        message=f"Booking {booking.reference} completed {booking.operation_type}.",
        payload={"booking_id": booking.id, "warehouse_id": booking.warehouse_id},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="operation.completed",
        entity_type="operation",
        entity_id=operation.id,
        details={"booking_id": booking.id, "duration_minutes": operation.duration_minutes},
    )
    commit(db)
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    queue_event(db, "dock:updated", {"warehouse_id": booking.warehouse_id})
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})

    # Assign the next eligible truck now that a dock is free.
    auto_assign_next(db, booking.warehouse_id, actor_id=actor.id)
    return operation


def auto_assign_next(db: Session, warehouse_id: int, actor_id: int | None = None) -> None:
    entries = db.scalars(active_queue_statement(warehouse_id)).all()
    for entry in entries:
        if entry.status not in (QueueStatus.CHECKED_IN.value, QueueStatus.WAITING.value):
            continue
        booking = load_booking(db, entry.booking_id)
        assignment = assign_best_dock(db, booking, actor_id=actor_id)
        if assignment is not None:
            notify(
                db,
                user_ids=[booking.driver_id],
                type="queue_position_changed",
                title="Dock assigned",
                message=f"Dock is ready for booking {booking.reference}.",
                payload={"booking_id": booking.id, "dock_number": assignment.dock.dock_number},
            )
            commit(db)
            return


def mark_no_show(db: Session, booking_id: int, actor: User, reason: str | None = None) -> Booking:
    _check_staff_actor(actor)
    booking = db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    if booking.status in ActiveBookingStatuses.TERMINAL:
        raise APIError(409, "invalid_status", "Booking is already closed")
    slot = db.scalar(select(TimeSlot).where(TimeSlot.id == booking.time_slot_id).with_for_update())
    if slot is not None and slot.booked_count > 0:
        slot.booked_count -= 1
    assignment = get_active_assignment(db, booking.id)
    if assignment is not None:
        release_assignment(db, assignment)
    operation = db.scalar(select(Operation).where(Operation.booking_id == booking.id))
    if operation is not None and operation.status == OperationStatus.NOT_STARTED.value:
        db.delete(operation)
    remove_from_queue(db, booking.id, booking.warehouse_id)
    booking.status = BookingStatus.NO_SHOW.value
    booking.qr_token = None
    booking.qr_token_hash = None
    booking.cancellation_reason = reason or "Marked as no-show by warehouse staff"
    commit(db)

    notify(
        db,
        user_ids=[booking.driver_id],
        type="booking_no_show",
        title="Booking marked no-show",
        message=f"Booking {booking.reference} was marked as no-show.",
        payload={"booking_id": booking.id},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="booking.no_show",
        entity_type="booking",
        entity_id=booking.id,
        details={"reason": booking.cancellation_reason},
    )
    commit(db)
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    return load_booking(db, booking.id)
