from datetime import date, time
from typing import Self

from pydantic import BaseModel

from app.schemas.common import ORMModel


class TimeSlotOut(ORMModel):
    id: int
    warehouse_id: int
    slot_date: date
    start_time: time
    end_time: time
    capacity: int
    booked_count: int
    available_count: int
    is_active: bool

    @classmethod
    def from_slot(cls, slot) -> Self:
        return cls(
            id=slot.id,
            warehouse_id=slot.warehouse_id,
            slot_date=slot.slot_date,
            start_time=slot.start_time,
            end_time=slot.end_time,
            capacity=slot.capacity,
            booked_count=slot.booked_count,
            available_count=max(0, slot.capacity - slot.booked_count),
            is_active=slot.is_active,
        )


class DailyAvailabilityOut(BaseModel):
    date: date
    is_operating_day: bool
    slots: list[TimeSlotOut]
