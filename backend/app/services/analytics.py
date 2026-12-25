import csv
import io
from collections import defaultdict
from collections.abc import Sequence
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import (
    ActiveQueueStatuses,
    AssignmentStatus,
    BookingStatus,
    DockStatus,
    OperationStatus,
    OperationType,
)
from app.core.timezone import local_to_utc, warehouse_now
from app.models import Booking, Dock, Operation, QueueEntry, Warehouse
from app.schemas.analytics import (
    AnalyticsReport,
    DailyTrendPoint,
    DockUtilizationPoint,
    OverviewMetrics,
)


def _default_warehouse(db: Session, warehouse_id: int | None = None) -> Warehouse | None:
    if warehouse_id is not None:
        return db.get(Warehouse, warehouse_id)
    return db.scalar(select(Warehouse).where(Warehouse.is_active.is_(True)).order_by(Warehouse.id))


def _local_day_bounds(warehouse: Warehouse, day: date) -> tuple[datetime, datetime]:
    return (
        local_to_utc(datetime.combine(day, time.min), warehouse.timezone),
        local_to_utc(datetime.combine(day + timedelta(days=1), time.min), warehouse.timezone),
    )


def get_overview_metrics(db: Session, warehouse_id: int | None = None, day: date | None = None) -> OverviewMetrics:
    warehouse = _default_warehouse(db, warehouse_id)
    local_day = day or (warehouse_now(warehouse).date() if warehouse else datetime.now(UTC).date())
    start_utc, end_utc = (
        _local_day_bounds(warehouse, local_day)
        if warehouse
        else (
            datetime.combine(local_day, time.min, tzinfo=UTC),
            datetime.combine(local_day + timedelta(days=1), time.min, tzinfo=UTC),
        )
    )
    filter_warehouse = warehouse.id if warehouse else None

    booking_conditions = [Booking.created_at >= start_utc, Booking.created_at < end_utc]
    if filter_warehouse:
        booking_conditions.append(Booking.warehouse_id == filter_warehouse)
    total_bookings = db.scalar(select(func.count(Booking.id)).where(*booking_conditions)) or 0
    confirmed = (
        db.scalar(
            select(func.count(Booking.id)).where(
                *booking_conditions,
                Booking.status.in_([BookingStatus.CONFIRMED.value, BookingStatus.ARRIVED.value]),
            )
        )
        or 0
    )
    completed_today = (
        db.scalar(
            select(func.count(Booking.id)).where(
                *booking_conditions,
                Booking.status == BookingStatus.COMPLETED.value,
            )
        )
        or 0
    )

    queue_conditions: list[ColumnElement[bool]] = [QueueEntry.status.in_(ActiveQueueStatuses.VALUES)]
    if filter_warehouse:
        queue_conditions.append(QueueEntry.warehouse_id == filter_warehouse)
    waiting = db.scalar(select(func.count(QueueEntry.id)).where(*queue_conditions)) or 0

    op_conditions = [Operation.status == OperationStatus.IN_PROGRESS.value]
    if filter_warehouse:
        op_conditions.append(Operation.warehouse_id == filter_warehouse)
    active_loading = (
        db.scalar(select(func.count(Operation.id)).where(*op_conditions, Operation.operation_type == OperationType.LOADING.value))
        or 0
    )
    active_unloading = (
        db.scalar(select(func.count(Operation.id)).where(*op_conditions, Operation.operation_type == OperationType.UNLOADING.value))
        or 0
    )

    dock_conditions = [Dock.warehouse_id == filter_warehouse] if filter_warehouse else []
    docks = db.scalars(select(Dock).where(*dock_conditions)).all()
    available_docks = sum(1 for d in docks if d.status == DockStatus.AVAILABLE.value)
    occupied_docks = sum(1 for d in docks if d.status in (DockStatus.OCCUPIED.value, DockStatus.RESERVED.value))
    maintenance_docks = sum(1 for d in docks if d.status == DockStatus.MAINTENANCE.value)

    now = datetime.now(UTC)
    delayed = 0
    for entry in db.scalars(
        select(QueueEntry)
        .where(*queue_conditions)
        .options(selectinload(QueueEntry.booking).selectinload(Booking.time_slot))
    ).all():
        waited = (now - entry.joined_at).total_seconds() / 60
        slot = entry.booking.time_slot
        slot_late = False
        if slot is not None and warehouse:
            _, slot_end = _local_day_bounds(warehouse, slot.slot_date)
            slot_late = now > slot_end + timedelta(minutes=30)
        if waited > 60 or slot_late:
            delayed += 1

    return OverviewMetrics(
        date=local_day,
        total_bookings_today=total_bookings,
        confirmed_bookings=confirmed,
        waiting_trucks=waiting,
        active_loading=active_loading,
        active_unloading=active_unloading,
        completed_operations=completed_today,
        available_docks=available_docks,
        occupied_docks=occupied_docks,
        maintenance_docks=maintenance_docks,
        delayed_trucks=delayed,
    )


def get_analytics_report(
    db: Session,
    start_date: date,
    end_date: date,
    warehouse_id: int | None = None,
) -> AnalyticsReport:
    warehouse = _default_warehouse(db, warehouse_id)
    tz = warehouse.timezone if warehouse else "UTC"
    start_utc = local_to_utc(datetime.combine(start_date, time.min), tz)
    end_utc = local_to_utc(datetime.combine(end_date + timedelta(days=1), time.min), tz)
    wid = warehouse.id if warehouse else None

    booking_where = [Booking.created_at >= start_utc, Booking.created_at < end_utc]
    op_where = [Operation.completed_at >= start_utc, Operation.completed_at < end_utc]
    if wid:
        booking_where.append(Booking.warehouse_id == wid)
        op_where.append(Operation.warehouse_id == wid)

    bookings = db.scalars(
        select(Booking)
        .where(*booking_where)
        .options(selectinload(Booking.time_slot))
    ).all()
    operations = db.scalars(select(Operation).where(*op_where)).all()

    arrivals = sum(1 for b in bookings if b.checked_in_at is not None)
    cancelled = sum(1 for b in bookings if b.status == BookingStatus.CANCELLED.value)
    no_show = sum(1 for b in bookings if b.status == BookingStatus.NO_SHOW.value)

    # Average waiting time from check-in to operation start.
    op_by_booking = {op.booking_id: op for op in operations}
    waits = [
        (op.started_at - b.checked_in_at).total_seconds() / 60
        for b in bookings
        if b.checked_in_at and (op := op_by_booking.get(b.id)) and op.started_at
    ]
    avg_wait = round(sum(waits) / len(waits), 1) if waits else 0.0

    load_durations = [
        op.duration_minutes or 0
        for op in operations
        if op.operation_type == OperationType.LOADING.value and op.duration_minutes
    ]
    unload_durations = [
        op.duration_minutes or 0
        for op in operations
        if op.operation_type == OperationType.UNLOADING.value and op.duration_minutes
    ]
    avg_load = round(sum(load_durations) / len(load_durations), 1) if load_durations else 0.0
    avg_unload = round(sum(unload_durations) / len(unload_durations), 1) if unload_durations else 0.0

    daily_counts: dict[date, dict[str, int]] = defaultdict(lambda: {"bookings": 0, "completed": 0, "cancelled": 0, "no_show": 0})
    zone = ZoneInfo(tz)
    for b in bookings:
        day = b.created_at.astimezone(zone).date()
        daily_counts[day]["bookings"] += 1
        if b.status == BookingStatus.COMPLETED.value:
            daily_counts[day]["completed"] += 1
        elif b.status == BookingStatus.CANCELLED.value:
            daily_counts[day]["cancelled"] += 1
        elif b.status == BookingStatus.NO_SHOW.value:
            daily_counts[day]["no_show"] += 1
    trends = []
    day = start_date
    while day <= end_date:
        counts = daily_counts[day]
        trends.append(DailyTrendPoint(date=day, **counts))
        day += timedelta(days=1)

    dock_conditions = [Dock.warehouse_id == wid] if wid else []
    docks = db.scalars(select(Dock).where(*dock_conditions).order_by(Dock.dock_number)).all()
    busy_by_dock: dict[int, list[int]] = defaultdict(lambda: [0, 0])
    from app.models import DockAssignment

    assignment_dock = {
        a.id: a.dock_id
        for a in db.scalars(
            select(DockAssignment).where(DockAssignment.status == AssignmentStatus.RELEASED.value)
        ).all()
    }
    for op in operations:
        dock_id = assignment_dock.get(op.dock_assignment_id)
        if dock_id is not None:
            busy_by_dock[dock_id][0] += 1
            busy_by_dock[dock_id][1] += op.duration_minutes or 0
    window_minutes = max(1, int((end_utc - start_utc).total_seconds() // 60))
    utilization = [
        DockUtilizationPoint(
            dock_number=dock.dock_number,
            completed_operations=busy_by_dock[dock.id][0],
            busy_minutes=busy_by_dock[dock.id][1],
            utilization_percent=round(min(100.0, (busy_by_dock[dock.id][1] / window_minutes) * 100), 1),
        )
        for dock in docks
    ]

    return AnalyticsReport(
        start_date=start_date,
        end_date=end_date,
        total_arrivals=arrivals,
        completed_operations=len(operations),
        cancelled_bookings=cancelled,
        no_show_bookings=no_show,
        average_wait_minutes=avg_wait,
        average_loading_minutes=avg_load,
        average_unloading_minutes=avg_unload,
        daily_trends=trends,
        dock_utilization=utilization,
    )


def report_to_csv(report: AnalyticsReport, bookings: Sequence[Booking]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Smart Warehouse Operational Report", f"{report.start_date} to {report.end_date}"])
    writer.writerow([])
    for label, value in [
        ("Total arrivals", report.total_arrivals),
        ("Completed operations", report.completed_operations),
        ("Cancelled bookings", report.cancelled_bookings),
        ("No-show bookings", report.no_show_bookings),
        ("Average wait (minutes)", report.average_wait_minutes),
        ("Average loading (minutes)", report.average_loading_minutes),
        ("Average unloading (minutes)", report.average_unloading_minutes),
    ]:
        writer.writerow([label, value])
    writer.writerow([])
    writer.writerow(["Date", "Bookings", "Completed", "Cancelled", "No-show"])
    for point in report.daily_trends:
        writer.writerow([point.date, point.bookings, point.completed, point.cancelled, point.no_show])
    writer.writerow([])
    writer.writerow(["Dock", "Completed operations", "Busy minutes", "Utilisation %"])
    for dock in report.dock_utilization:
        writer.writerow([dock.dock_number, dock.completed_operations, dock.busy_minutes, dock.utilization_percent])
    writer.writerow([])
    writer.writerow(["Booking reference", "Truck", "Operation", "Status", "Slot date", "Created at (UTC)"])
    for b in bookings:
        writer.writerow(
            [
                b.reference,
                b.truck.registration_number,
                b.operation_type,
                b.status,
                b.time_slot.slot_date,
                b.created_at.isoformat(),
            ]
        )
    return buffer.getvalue()
