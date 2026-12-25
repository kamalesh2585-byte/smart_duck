from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import ORMModel


class NotificationOut(ORMModel):
    id: int
    type: str
    title: str
    message: str
    payload: dict
    is_read: bool
    created_at: datetime


class AuditLogOut(ORMModel):
    id: int
    actor_id: int | None
    actor_name: str | None = None
    action: str
    entity_type: str
    entity_id: str | None
    details: dict
    ip_address: str | None
    created_at: datetime


class MarkReadRequest(BaseModel):
    ids: list[int] | None = None
