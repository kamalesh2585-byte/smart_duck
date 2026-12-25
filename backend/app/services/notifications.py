from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.models import Notification, User
from app.websocket.events import queue_event


def notify(
    db: Session,
    *,
    user_ids: list[int] | None = None,
    roles: list[UserRole] | None = None,
    type: str,
    title: str,
    message: str,
    payload: dict[str, Any] | None = None,
) -> None:
    recipient_ids: set[int] = set(user_ids or [])
    if roles:
        role_values = [r.value for r in roles]
        stmt = select(User.id).where(User.role.in_(role_values), User.is_active.is_(True))
        recipient_ids.update(db.scalars(stmt).all())
    if not recipient_ids:
        return
    for uid in recipient_ids:
        db.add(
            Notification(
                user_id=uid,
                type=type,
                title=title,
                message=message,
                payload=payload or {},
            )
        )
        queue_event(
            db,
            "notification",
            {
                "type": type,
                "title": title,
                "message": message,
                "payload": payload or {},
            },
            user_id=uid,
        )
