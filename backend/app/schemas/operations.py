from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import OperationStatus, OperationType
from app.schemas.common import ORMModel


class OperationStartRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=500)


class OperationCompleteRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=500)
    duration_minutes: int | None = Field(default=None, ge=1, le=1440)


class OperationOut(ORMModel):
    id: int
    booking_id: int
    booking_reference: str
    truck_registration: str
    dock_id: int
    dock_number: str
    warehouse_id: int
    operation_type: OperationType
    status: OperationStatus
    started_at: datetime | None
    completed_at: datetime | None
    duration_minutes: int | None
    notes: str | None
