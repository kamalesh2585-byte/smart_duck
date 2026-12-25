from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db_utils import commit
from app.core.errors import APIError
from app.core.timezone import slot_bounds_utc, warehouse_now
from app.models import SlotConfiguration, TimeSlot, Warehouse
from app.schemas.slots import DailyAvailabilityOut, TimeSlotOut


def _time_from_minutes(minutes: int) -> time:
    return time(minutes // 60, minutes % 60)


def _minutes_from_time(value: time) -> int:
    return value.hour * 60 + value.minute


def ensure_slots_for_range(db: Session, warehouse: Warehouse, start: date, end: date) -> list[TimeSlot]:
    config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse.id))
    if config is None:
        config = SlotConfiguration(warehouse_id=warehouse.id)
        db.add(config)
        db.flush()

    open_min = _minutes_from_time(warehouse.opening_time)
    close_min = _minutes_from_time(warehouse.closing_time)
    duration = config.slot_duration_minutes
    if close_min <= open_min:
        raise APIError(400, "invalid_hours", "Warehouse closing time must be after opening time")

    existing = {
        (s.slot_date, s.start_time): s
        for s in db.scalars(
            select(TimeSlot).where(
                TimeSlot.warehouse_id == warehouse.id,
                TimeSlot.slot_date >= start,
                TimeSlot.slot_date <= end,
            )
        ).all()
    }

    created: list[TimeSlot] = []
    day = start
    while day <= end:
        if day.weekday() in (warehouse.operating_days or []):
            for slot_start in range(open_min, close_min, duration):
                slot_end = min(slot_start + duration, close_min)
                if slot_end - slot_start < 15:
                    continue
                key = (day, _time_from_minutes(slot_start))
                if key not in existing:
                    slot = TimeSlot(
                        warehouse_id=warehouse.id,
                        slot_date=day,
                        start_time=key[1],
                        end_time=_time_from_minutes(slot_end),
                        capacity=config.default_capacity,
                        booked_count=0,
                        is_active=True,
                    )
                    db.add(slot)
                    existing[key] = slot
                    created.append(slot)
        day += timedelta(days=1)
    if created:
        commit(db)
    return list(existing.values())


def get_availability(db: Session, warehouse: Warehouse, start: date, end: date) -> list[DailyAvailabilityOut]:
    now_utc = datetime.now(UTC)
    slots = ensure_slots_for_range(db, warehouse, start, end)
    by_date: dict[date, list[TimeSlotOut]] = {}
    for slot in slots:
        start_utc, _end_utc = slot_bounds_utc(slot.slot_date, slot.start_time, slot.end_time, warehouse.timezone)
        if start_utc <= now_utc or not slot.is_active:
            continue
        by_date.setdefault(slot.slot_date, []).append(TimeSlotOut.from_slot(slot))
    day = start
    result: list[DailyAvailabilityOut] = []
    while day <= end:
        result.append(
            DailyAvailabilityOut(
                date=day,
                is_operating_day=day.weekday() in (warehouse.operating_days or []),
                slots=sorted(by_date.get(day, []), key=lambda s: s.start_time),
            )
        )
        day += timedelta(days=1)
    return result


def get_slot_by_id(db: Session, slot_id: int) -> TimeSlot:
    slot = db.get(TimeSlot, slot_id)
    if slot is None:
        raise APIError(404, "slot_not_found", "Time slot not found")
    return slot


def validate_slot_bookable(db: Session, warehouse: Warehouse, slot: TimeSlot) -> None:
    if slot.warehouse_id != warehouse.id or not slot.is_active:
        raise APIError(400, "slot_unavailable", "Selected slot is not available for this warehouse")
    config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse.id))
    local_now = warehouse_now(warehouse)
    today = local_now.date()
    if slot.slot_date < today or slot.slot_date > today + timedelta(days=(config.advance_booking_days if config else 14)):
        raise APIError(400, "slot_out_of_range", "Selected date is outside the bookable window")
    start_utc, _end_utc = slot_bounds_utc(slot.slot_date, slot.start_time, slot.end_time, warehouse.timezone)
    if start_utc <= datetime.now(UTC):
        raise APIError(400, "slot_expired", "Selected slot has already started")
