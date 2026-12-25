from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import DockStatus
from app.schemas.common import ORMModel


class DockCreate(BaseModel):
    warehouse_id: int
    dock_number: str = Field(min_length=1, max_length=20)
    dock_type: str = Field(default="Standard", max_length=60)
    supported_truck_types: list[str] = Field(default_factory=list)
    max_capacity_kg: int = Field(gt=0, le=100000)
    supports_loading: bool = True
    supports_unloading: bool = True
    notes: str | None = Field(default=None, max_length=500)


class DockUpdate(BaseModel):
    dock_type: str | None = Field(default=None, max_length=60)
    supported_truck_types: list[str] | None = None
    max_capacity_kg: int | None = Field(default=None, gt=0, le=100000)
    supports_loading: bool | None = None
    supports_unloading: bool | None = None
    status: DockStatus | None = None
    notes: str | None = Field(default=None, max_length=500)


class DockOut(ORMModel):
    id: int
    warehouse_id: int
    dock_number: str
    dock_type: str
    supported_truck_types: list[str]
    max_capacity_kg: int
    supports_loading: bool
    supports_unloading: bool
    status: DockStatus
    notes: str | None
    current_booking_reference: str | None = None
    current_truck_registration: str | None = None
    created_at: datetime


class DockMaintenanceCreate(BaseModel):
    dock_id: int
    start_at: datetime
    end_at: datetime
    reason: str = Field(min_length=3, max_length=255)


class DockMaintenanceOut(ORMModel):
    id: int
    dock_id: int
    start_at: datetime
    end_at: datetime
    reason: str
    created_at: datetime


class DockAssignmentOut(ORMModel):
    id: int
    booking_id: int
    booking_reference: str
    truck_registration: str
    dock_id: int
    dock_number: str
    warehouse_id: int
    status: str
    is_override: bool
    assigned_at: datetime
    released_at: datetime | None


class ManualAssignmentRequest(BaseModel):
    booking_id: int
    dock_id: int
    reason: str | None = Field(default=None, max_length=255)
