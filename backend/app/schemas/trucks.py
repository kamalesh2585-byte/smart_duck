from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class TruckCreate(BaseModel):
    registration_number: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9 -]+$")
    truck_type: str = Field(min_length=2, max_length=60)
    capacity_kg: int = Field(gt=0, le=100000)


class TruckUpdate(BaseModel):
    truck_type: str | None = Field(default=None, min_length=2, max_length=60)
    capacity_kg: int | None = Field(default=None, gt=0, le=100000)
    is_active: bool | None = None


class TruckOut(ORMModel):
    id: int
    driver_id: int
    registration_number: str
    truck_type: str
    capacity_kg: int
    is_active: bool
    created_at: datetime
