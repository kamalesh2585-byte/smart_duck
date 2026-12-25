from datetime import datetime, time

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class SlotConfigurationOut(ORMModel):
    id: int
    warehouse_id: int
    slot_duration_minutes: int
    default_capacity: int
    advance_booking_days: int
    default_loading_minutes: int
    default_unloading_minutes: int
    priority_rules: dict


class SlotConfigurationUpdate(BaseModel):
    slot_duration_minutes: int | None = Field(default=None, ge=15, le=480)
    default_capacity: int | None = Field(default=None, ge=1, le=100)
    advance_booking_days: int | None = Field(default=None, ge=1, le=90)
    default_loading_minutes: int | None = Field(default=None, ge=5, le=480)
    default_unloading_minutes: int | None = Field(default=None, ge=5, le=480)
    priority_rules: dict | None = None


class WarehouseCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    code: str = Field(min_length=2, max_length=30, pattern=r"^[A-Z0-9_-]+$")
    address: str = Field(min_length=4, max_length=255)
    timezone: str = "UTC"
    opening_time: time = time(6, 0)
    closing_time: time = time(22, 0)
    operating_days: list[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4, 5, 6])
    slot_duration_minutes: int = Field(default=60, ge=15, le=480)
    default_capacity: int = Field(default=3, ge=1, le=100)
    advance_booking_days: int = Field(default=14, ge=1, le=90)
    default_loading_minutes: int = Field(default=45, ge=5, le=480)
    default_unloading_minutes: int = Field(default=40, ge=5, le=480)


class WarehouseUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    address: str | None = Field(default=None, min_length=4, max_length=255)
    timezone: str | None = None
    opening_time: time | None = None
    closing_time: time | None = None
    operating_days: list[int] | None = None
    is_active: bool | None = None


class WarehouseOut(ORMModel):
    id: int
    name: str
    code: str
    address: str
    timezone: str
    opening_time: time
    closing_time: time
    operating_days: list[int]
    is_active: bool
    created_at: datetime
    slot_configuration: SlotConfigurationOut | None = None
