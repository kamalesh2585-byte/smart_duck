from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db_utils import commit
from app.core.enums import (
    AssignmentStatus,
    BookingStatus,
    DockStatus,
    OperationStatus,
    QueueStatus,
    UserRole,
)
from app.core.errors import APIError
from app.models import Booking, Dock, DockAssignment, Operation, QueueEntry
from app.services.audit import log_audit
from app.services.notifications import notify
from app.services.wait_time import compatible_docks, recalculate_estimates
from app.websocket.events import queue_event


def score_docks(booking: Booking, docks: list[Dock], waited_minutes: float = 0.0) -> list[tuple[Dock, float]]:
    eligible = compatible_docks(booking, docks)
    truck = booking.truck
    scored: list[tuple[Dock, float]] = []
    for dock in eligible:
        score = 100.0
        headroom = max(0, dock.max_capacity_kg - truck.capacity_kg)
        score -= min(25.0, (headroom / max(1, dock.max_capacity_kg)) * 25.0)
        if dock.dock_type.lower() == truck.truck_type.lower():
            score += 12.0
        elif truck.truck_type.lower() in dock.dock_type.lower():
            score += 6.0
        if dock.supports_loading and dock.supports_unloading:
            score += 3.0
        score += min(10.0, waited_minutes / 10.0)
        scored.append((dock, score))
    scored.sort(key=lambda pair: (-pair[1], pair[0].dock_number, pair[0].id))
    return scored


def get_active_assignment(db: Session, booking_id: int) -> DockAssignment | None:
    return db.scalar(
        select(DockAssignment).where(
            DockAssignment.booking_id == booking_id,
            DockAssignment.status == AssignmentStatus.ACTIVE.value,
        )
    )


def release_assignment(db: Session, assignment: DockAssignment) -> None:
    dock = db.get(Dock, assignment.dock_id)
    assignment.status = AssignmentStatus.RELEASED.value
    assignment.released_at = datetime.now(UTC)
    if dock is not None and dock.status != DockStatus.MAINTENANCE.value and dock.status != DockStatus.DISABLED.value:
        dock.status = DockStatus.AVAILABLE.value
    db.flush()
    queue_event(db, "dock:updated", {"warehouse_id": assignment.warehouse_id, "dock_id": assignment.dock_id})


def assign_best_dock(
    db: Session,
    booking: Booking,
    *,
    actor_id: int | None = None,
    override: bool = False,
    dock_id: int | None = None,
    reason: str | None = None,
) -> DockAssignment | None:
    """Atomically assign the most suitable compatible dock, or a specified dock for authorised overrides."""
    docks_query = select(Dock).where(Dock.warehouse_id == booking.warehouse_id).order_by(Dock.id)
    if dock_id is not None:
        docks_query = docks_query.where(Dock.id == dock_id)
    docks = db.scalars(docks_query.with_for_update()).all()
    if not docks:
        return None

    existing = get_active_assignment(db, booking.id)
    if existing is not None and not override:
        return existing

    target: Dock | None
    if dock_id is not None:
        target = docks[0]
        if target.status != DockStatus.AVAILABLE.value:
            raise APIError(409, "dock_unavailable", f"Dock {target.dock_number} is not available")
        if not compatible_docks(booking, [target]):
            raise APIError(
                409,
                "dock_incompatible",
                f"Dock {target.dock_number} cannot handle this truck or operation",
            )
    else:
        entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
        waited = (datetime.now(UTC) - entry.joined_at).total_seconds() / 60 if entry else 0.0
        free_docks = [d for d in docks if d.status == DockStatus.AVAILABLE.value]
        ranked = score_docks(booking, free_docks, waited)
        target = ranked[0][0] if ranked else None
        if target is None:
            return None

    if existing is not None:
        release_assignment(db, existing)

    now = datetime.now(UTC)
    assignment = DockAssignment(
        booking_id=booking.id,
        dock_id=target.id,
        warehouse_id=booking.warehouse_id,
        assigned_by_id=actor_id,
        status=AssignmentStatus.ACTIVE.value,
        is_override=override and dock_id is not None,
        assigned_at=now,
    )
    db.add(assignment)
    db.flush()

    target.status = DockStatus.RESERVED.value
    booking.status = BookingStatus.DOCK_ASSIGNED.value

    entry = db.scalar(select(QueueEntry).where(QueueEntry.booking_id == booking.id))
    if entry is not None:
        entry.status = QueueStatus.DOCK_ASSIGNED.value

    operation = db.scalar(select(Operation).where(Operation.booking_id == booking.id))
    if operation is None:
        db.add(
            Operation(
                booking_id=booking.id,
                dock_assignment_id=assignment.id,
                warehouse_id=booking.warehouse_id,
                operation_type=booking.operation_type,
                status=OperationStatus.NOT_STARTED.value,
            )
        )
    else:
        operation.dock_assignment_id = assignment.id

    recalculate_estimates(db, booking.warehouse_id)
    commit(db)

    notify(
        db,
        user_ids=[booking.driver_id],
        type="dock_assigned",
        title="Dock assigned",
        message=f"Dock {target.dock_number} has been assigned to booking {booking.reference}.",
        payload={"booking_id": booking.id, "dock_number": target.dock_number, "warehouse_id": booking.warehouse_id},
    )
    notify(
        db,
        roles=[UserRole.STAFF, UserRole.ADMIN],
        type="dock_assigned",
        title="Dock assigned",
        message=f"Booking {booking.reference} ({booking.truck.registration_number}) assigned to dock {target.dock_number}.",
        payload={"booking_id": booking.id, "dock_number": target.dock_number, "warehouse_id": booking.warehouse_id},
    )
    log_audit(
        db,
        actor_id=actor_id,
        action="dock.override" if assignment.is_override else "dock.auto_assign",
        entity_type="dock_assignment",
        entity_id=assignment.id,
        details={
            "booking_id": booking.id,
            "dock_id": target.id,
            "dock_number": target.dock_number,
            "reason": reason,
        },
    )
    commit(db)

    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    queue_event(db, "dock:updated", {"warehouse_id": booking.warehouse_id, "dock_id": target.id})
    queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    return assignment
