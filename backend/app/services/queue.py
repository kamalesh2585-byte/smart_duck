from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import ActiveQueueStatuses, AssignmentStatus, OperationType, QueueStatus, UserRole
from app.core.errors import APIError
from app.core.timezone import slot_bounds_utc
from app.models import Booking, Dock, DockAssignment, QueueEntry
from app.schemas.queue import QueueEntryOut, QueuePositionOut
from app.services.audit import log_audit
from app.services.notifications import notify
from app.services.wait_time import recalculate_estimates
from app.websocket.events import queue_event


def active_queue_statement(warehouse_id: int | None = None):
    stmt = (
        select(QueueEntry)
        .where(QueueEntry.status.in_(ActiveQueueStatuses.VALUES))
        .options(
            selectinload(QueueEntry.booking).selectinload(Booking.driver),
            selectinload(QueueEntry.booking).selectinload(Booking.truck),
            selectinload(QueueEntry.booking).selectinload(Booking.time_slot),
            selectinload(QueueEntry.booking).selectinload(Booking.warehouse),
        )
        .order_by(QueueEntry.priority.desc(), QueueEntry.joined_at.asc(), QueueEntry.id.asc())
    )
    if warehouse_id is not None:
        stmt = stmt.where(QueueEntry.warehouse_id == warehouse_id)
    return stmt


def get_queue(db: Session, warehouse_id: int | None = None) -> list[QueueEntryOut]:
    entries = db.scalars(active_queue_statement(warehouse_id)).all()
    for wid in sorted({entry.warehouse_id for entry in entries}):
        recalculate_estimates(db, wid, entries=[entry for entry in entries if entry.warehouse_id == wid])
    # One join replaces an assignment query and a dock lookup for every truck.
    dock_by_booking = dict(db.execute(
        select(DockAssignment.booking_id, Dock.dock_number)
        .join(Dock, Dock.id == DockAssignment.dock_id)
        .where(DockAssignment.booking_id.in_([entry.booking_id for entry in entries]),
               DockAssignment.status == AssignmentStatus.ACTIVE.value)
    ).all()) if entries else {}
    now = datetime.now(UTC)
    result: list[QueueEntryOut] = []
    for position, entry in enumerate(entries, start=1):
        booking = entry.booking
        dock_number = dock_by_booking.get(booking.id)
        scheduled_start = None
        if booking.time_slot is not None:
            scheduled_start, _ = slot_bounds_utc(
                booking.time_slot.slot_date,
                booking.time_slot.start_time,
                booking.time_slot.end_time,
                booking.warehouse.timezone,
            )
        estimated_start = None
        if entry.estimated_wait_minutes is not None:
            estimated_start = now + timedelta(minutes=entry.estimated_wait_minutes)
        entry_status = QueueStatus(entry.status)
        if booking.operation_type == OperationType.LOADING.value and entry_status == QueueStatus.UNLOADING:
            entry_status = QueueStatus.LOADING
        result.append(
            QueueEntryOut(
                id=entry.id,
                booking_id=booking.id,
                booking_reference=booking.reference,
                driver_name=booking.driver.full_name,
                truck_registration=booking.truck.registration_number,
                truck_type=booking.truck.truck_type,
                truck_capacity_kg=booking.truck.capacity_kg,
                warehouse_id=entry.warehouse_id,
                operation_type=OperationType(booking.operation_type),
                status=entry_status,
                priority=entry.priority,
                position=position,
                joined_at=entry.joined_at,
                waited_minutes=max(0, int((now - entry.joined_at).total_seconds() // 60)),
                estimated_wait_minutes=entry.estimated_wait_minutes,
                estimated_start_at=estimated_start,
                dock_number=dock_number,
                scheduled_slot_start=scheduled_start,
            )
        )
    return result


def get_driver_queue_position(db: Session, driver_id: int) -> QueuePositionOut:
    entry = db.scalar(
        select(QueueEntry)
        .join(Booking, Booking.id == QueueEntry.booking_id)
        .where(
            Booking.driver_id == driver_id,
            QueueEntry.status.in_(ActiveQueueStatuses.VALUES),
        )
        .order_by(QueueEntry.joined_at.desc())
        .limit(1)
    )
    if entry is None:
        raise APIError(404, "no_active_queue_entry", "You are not currently in a live queue")
    queue = get_queue(db, entry.warehouse_id)
    match = next((item for item in queue if item.booking_id == entry.booking_id), None)
    if match is None:
        raise APIError(404, "no_active_queue_entry", "You are not currently in a live queue")
    return QueuePositionOut(
        booking_reference=match.booking_reference,
        position=match.position,
        trucks_ahead=max(0, match.position - 1),
        estimated_wait_minutes=match.estimated_wait_minutes or 0,
        estimated_start_at=match.estimated_start_at,
        assigned_dock=match.dock_number,
        status=match.status,
        last_updated=datetime.now(UTC),
    )


def enter_queue(db: Session, booking: Booking) -> QueueEntry:
    existing = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
    if existing is not None:
        return existing
    now = datetime.now(UTC)
    entry = QueueEntry(
        booking_id=booking.id,
        warehouse_id=booking.warehouse_id,
        status=QueueStatus.CHECKED_IN.value,
        priority=booking.priority,
        joined_at=now,
    )
    db.add(entry)
    db.flush()
    recalculate_estimates(db, booking.warehouse_id)
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    return entry


def remove_from_queue(db: Session, booking_id: int, warehouse_id: int) -> None:
    entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking_id))
    if entry is not None:
        entry.status = QueueStatus.REMOVED.value
        entry.left_at = datetime.now(UTC)
        db.delete(entry)
        db.flush()
    recalculate_estimates(db, warehouse_id)
    queue_event(db, "queue:updated", {"warehouse_id": warehouse_id})


def update_priority(db: Session, booking: Booking, priority: int, actor) -> None:
    if actor.role not in (UserRole.ADMIN.value, UserRole.STAFF.value):
        raise APIError(403, "forbidden", "Only staff or administrators can change queue priority")
    booking.priority = priority
    entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
    if entry is not None:
        entry.priority = priority
    recalculate_estimates(db, booking.warehouse_id)
    notify(
        db,
        user_ids=[booking.driver_id],
        type="queue_priority_changed",
        title="Queue priority updated",
        message=f"Your booking {booking.reference} priority has been updated to level {priority}.",
        payload={"booking_id": booking.id, "priority": priority},
    )
    log_audit(
        db,
        actor_id=actor.id,
        action="queue.priority_updated",
        entity_type="booking",
        entity_id=booking.id,
        details={"priority": priority},
    )
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
