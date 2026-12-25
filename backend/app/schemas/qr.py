from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import OperationType, QRVerificationResult
from app.schemas.common import ORMModel


class QRCodeOut(BaseModel):
    booking_reference: str
    token: str
    image_data_url: str
    generated_at: datetime
    valid_until: datetime | None = None


class QRVerifyRequest(BaseModel):
    token: str | None = Field(default=None, max_length=128)
    booking_reference: str | None = Field(default=None, max_length=40)


class QRVerifyOut(ORMModel):
    result: QRVerificationResult
    message: str
    booking_id: int | None = None
    booking_reference: str | None = None
    driver_name: str | None = None
    truck_registration: str | None = None
    truck_type: str | None = None
    warehouse_id: int | None = None
    warehouse_name: str | None = None
    operation_type: OperationType | None = None
    goods_description: str | None = None
    slot_date: str | None = None
    slot_start_time: str | None = None
    checked_in_at: datetime | None = None


class QRVerificationRecordOut(ORMModel):
    id: int
    booking_id: int | None
    booking_reference: str | None = None
    result: str
    detail: str | None
    scanned_by_name: str
    scanned_at: datetime
