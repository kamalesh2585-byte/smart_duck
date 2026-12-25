from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import OperationType, QueueStatus
from app.schemas.common import ORMModel


class QueueEntryOut(ORMModel):
    id: int
    booking_id: int
    booking_reference: str
    driver_name: str
    truck_registration: str
    truck_type: str
    truck_capacity_kg: int
    warehouse_id: int
    operation_type: OperationType
    status: QueueStatus
    priority: int
    position: int
    joined_at: datetime
    waited_minutes: int
    estimated_wait_minutes: int | None
    estimated_start_at: datetime | None
    dock_number: str | None = None
    scheduled_slot_start: datetime | None = None


class QueuePositionOut(BaseModel):
    booking_reference: str
    position: int
    trucks_ahead: int
    estimated_wait_minutes: int
    estimated_start_at: datetime | None
    assigned_dock: str | None = None
    status: QueueStatus
    last_updated: datetime


class PriorityUpdateRequest(BaseModel):
    priority: int = Field(ge=0, le=3)
    reason: str | None = Field(default=None, max_length=255)
