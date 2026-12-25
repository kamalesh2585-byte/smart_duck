from pydantic import BaseModel, EmailStr, Field

from app.core.enums import UserRole
from app.schemas.auth import UserOut
from app.schemas.common import PaginatedResponse


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    role: UserRole
    warehouse_id: int | None = None
    employee_code: str | None = Field(default=None, max_length=40)
    license_number: str | None = Field(default=None, max_length=64)


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=32)
    is_active: bool | None = None
    warehouse_id: int | None = None
    employee_code: str | None = Field(default=None, max_length=40)
    license_number: str | None = Field(default=None, max_length=64)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=32)
    license_number: str | None = Field(default=None, max_length=64)
    password: str | None = Field(default=None, min_length=8, max_length=128)


UserListResponse = PaginatedResponse[UserOut]
