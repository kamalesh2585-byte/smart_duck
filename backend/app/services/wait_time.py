from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import cast

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import ActiveQueueStatuses, AssignmentStatus, DockStatus, OperationStatus, OperationType
from app.models import Booking, Dock, DockAssignment, Operation, QueueEntry, SlotConfiguration


def average_service_minutes(db: Session, warehouse_id: int, operation_type: str) -> float | None:
    cutoff = datetime.now(UTC) - timedelta(days=30)
    avg = db.scalar(
        select(func.avg(Operation.duration_minutes)).where(
            and_(
                Operation.warehouse_id == warehouse_id,
                Operation.operation_type == operation_type,
                Operation.status == OperationStatus.COMPLETED.value,
                Operation.completed_at >= cutoff,
                Operation.duration_minutes.is_not(None),
            )
        )
    )
    return float(avg) if avg is not None else None


class DurationEstimates:
    """Request-scoped cache of slot configuration and 30-day average service times."""

    def __init__(self, db: Session, warehouse_id: int) -> None:
        self.config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse_id))
        cutoff = datetime.now(UTC) - timedelta(days=30)
        rows = db.execute(
            select(Operation.operation_type, func.avg(Operation.duration_minutes)).where(
                and_(
                    Operation.warehouse_id == warehouse_id,
                    Operation.status == OperationStatus.COMPLETED.value,
                    Operation.completed_at >= cutoff,
                    Operation.duration_minutes.is_not(None),
                )
            ).group_by(Operation.operation_type)
        ).all()
        self.averages = {operation_type: float(cast(float, avg)) for operation_type, avg in rows if avg is not None}

    def estimate(self, operation_type: str, capacity_kg: int = 0) -> float:
        if self.config is None:
            default = 45 if operation_type == OperationType.LOADING.value else 40
        else:
            default = (
                self.config.default_loading_minutes
                if operation_type == OperationType.LOADING.value
                else self.config.default_unloading_minutes
            )
        historical = self.averages.get(operation_type)
        base = historical if historical is not None and historical >= 5 else float(default)
        # Heavier loads take marginally longer; capped at +20 minutes.
        load_factor = min(20.0, max(0.0, capacity_kg - 10000) / 1500.0)
        return round(base + load_factor, 1)


def service_duration_estimate(
    db: Session,
    warehouse_id: int,
    operation_type: str,
    capacity_kg: int = 0,
    cache: DurationEstimates | None = None,
) -> float:
    if cache is not None:
        return cache.estimate(operation_type, capacity_kg)
    config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse_id))
    if config is None:
        default = 45 if operation_type == OperationType.LOADING.value else 40
    else:
        default = (
            config.default_loading_minutes
            if operation_type == OperationType.LOADING.value
            else config.default_unloading_minutes
        )
    historical = average_service_minutes(db, warehouse_id, operation_type)
    base = historical if historical is not None and historical >= 5 else float(default)
    # Heavier loads take marginally longer; capped at +20 minutes.
    load_factor = min(20.0, max(0.0, capacity_kg - 10000) / 1500.0)
    return round(base + load_factor, 1)


def compatible_docks(booking: Booking, docks: Sequence[Dock]) -> list[Dock]:
    truck = booking.truck
    required_capability = (
        "supports_loading" if booking.operation_type == OperationType.LOADING.value else "supports_unloading"
    )
    result = []
    for dock in docks:
        if dock.status in (DockStatus.DISABLED.value, DockStatus.MAINTENANCE.value):
            continue
        if not getattr(dock, required_capability):
            continue
        if dock.max_capacity_kg < truck.capacity_kg:
            continue
        supported = dock.supported_truck_types or []
        if supported and truck.truck_type not in supported:
            continue
        result.append(dock)
    return result


def _initial_dock_availability(
    db: Session,
    docks: Sequence[Dock],
    now: datetime,
    cache: DurationEstimates,
) -> dict[int, datetime]:
    available_at = {dock.id: now for dock in docks}
    dock_ids = [d.id for d in docks]
    if not dock_ids:
        return available_at
    active_assignments = db.scalars(
        select(DockAssignment)
        .where(
            DockAssignment.status == AssignmentStatus.ACTIVE.value,
            DockAssignment.dock_id.in_(dock_ids),
        )
        .options(selectinload(DockAssignment.booking).selectinload(Booking.truck))
    ).all()
    operations = {
        operation.dock_assignment_id: operation
        for operation in db.scalars(
            select(Operation).where(
                Operation.dock_assignment_id.in_([assignment.id for assignment in active_assignments]),
                Operation.status == OperationStatus.IN_PROGRESS.value,
            )
        ).all()
    } if active_assignments else {}
    for assignment in active_assignments:
        operation = operations.get(assignment.id)
        if operation and operation.started_at:
            service = cache.estimate(
                operation.operation_type,
                assignment.booking.truck.capacity_kg,
            )
            finish_at = operation.started_at + timedelta(minutes=service)
            available_at[assignment.dock_id] = max(now, finish_at)
        else:
            available_at[assignment.dock_id] = now + timedelta(minutes=5)
    return available_at


def recalculate_estimates(db: Session, warehouse_id: int, *, entries: Sequence[QueueEntry] | None = None) -> None:
    """Recompute queue positions and expected wait times from current DB state."""
    docks = db.scalars(
        select(Dock).where(Dock.warehouse_id == warehouse_id).order_by(Dock.id)
    ).all()
    if entries is None:
        entries = db.scalars(
            select(QueueEntry)
            .where(
                QueueEntry.warehouse_id == warehouse_id,
                QueueEntry.status.in_(ActiveQueueStatuses.VALUES),
            )
            .options(
                selectinload(QueueEntry.booking).selectinload(Booking.truck),
                selectinload(QueueEntry.booking).selectinload(Booking.time_slot),
            )
            .order_by(QueueEntry.priority.desc(), QueueEntry.joined_at.asc(), QueueEntry.id.asc())
        ).all()

    now = datetime.now(UTC)
    cache = DurationEstimates(db, warehouse_id)
    dock_free_at = _initial_dock_availability(db, docks, now, cache)

    for _position, entry in enumerate(entries, start=1):
        booking = entry.booking
        eligible = compatible_docks(booking, docks)
        if not eligible:
            entry.estimated_wait_minutes = None
            continue
        best_dock = min(eligible, key=lambda d: dock_free_at[d.id])
        start_at = dock_free_at[best_dock.id]
        entry.estimated_wait_minutes = max(0, int(round((start_at - now).total_seconds() / 60)))
        service = cache.estimate(booking.operation_type, booking.truck.capacity_kg)
        dock_free_at[best_dock.id] = max(start_at, now) + timedelta(minutes=service)
