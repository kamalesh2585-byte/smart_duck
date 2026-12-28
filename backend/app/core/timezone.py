from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.errors import APIError
from app.models import Warehouse


def get_zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError as exc:
        raise APIError(400, "invalid_timezone", f"Unknown timezone: {name}") from exc


def warehouse_now(warehouse: Warehouse) -> datetime:
    return datetime.now(UTC).astimezone(get_zone(warehouse.timezone))


def local_to_utc(local_dt: datetime, tz_name: str) -> datetime:
    naive = local_dt.replace(tzinfo=None) if local_dt.tzinfo else local_dt
    return naive.replace(tzinfo=get_zone(tz_name)).astimezone(UTC)


def slot_bounds_utc(slot_date: date, start_time: time, end_time: time, tz_name: str) -> tuple[datetime, datetime]:
    """Convert slot bounds to UTC, supporting slots that end at or after midnight."""
    end_date = slot_date + timedelta(days=1) if end_time <= start_time else slot_date
    return (
        local_to_utc(datetime.combine(slot_date, start_time), tz_name),
        local_to_utc(datetime.combine(end_date, end_time), tz_name),
    )


def to_local_iso(dt: datetime, tz_name: str) -> str:
    return dt.astimezone(get_zone(tz_name)).isoformat()


def booking_day_bounds_utc(slot_date: date, tz_name: str) -> tuple[datetime, datetime]:
    """A gate pass covers its booked warehouse calendar date, ending at midnight."""
    return (
        local_to_utc(datetime.combine(slot_date, time.min), tz_name),
        local_to_utc(datetime.combine(slot_date + timedelta(days=1), time.min), tz_name),
    )
