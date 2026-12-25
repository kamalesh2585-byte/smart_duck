from datetime import date, datetime, time

from pydantic import BaseModel, Field

from app.core.enums import BookingStatus, OperationType
from app.schemas.common import ORMModel


class BookingCreate(BaseModel):
    warehouse_id: int
    truck_id: int
    time_slot_id: int
    operation_type: OperationType
    goods_description: str = Field(min_length=3, max_length=1000)
    notes: str | None = Field(default=None, max_length=500)


class BookingStatusUpdate(BaseModel):
    status: BookingStatus
    reason: str | None = Field(default=None, max_length=255)


class BookingCancelRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=255)


class BookingOut(ORMModel):
    id: int
    reference: str
    driver_id: int
    driver_name: str
    driver_email: str
    truck_id: int
    truck_registration: str
    truck_type: str
    truck_capacity_kg: int
    warehouse_id: int
    warehouse_name: str
    time_slot_id: int
    slot_date: date
    slot_start_time: time
    slot_end_time: time
    operation_type: OperationType
    goods_description: str
    status: BookingStatus
    priority: int
    has_qr: bool
    checked_in_at: datetime | None
    completed_at: datetime | None
    cancelled_at: datetime | None
    cancellation_reason: str | None
    notes: str | None
    dock_number: str | None = None
    dock_id: int | None = None
    queue_position: int | None = None
    estimated_wait_minutes: int | None = None
    created_at: datetime
    updated_at: datetime
