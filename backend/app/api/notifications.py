from collections.abc import Sequence

from fastapi import APIRouter, Depends
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user
from app.models import Notification, User
from app.schemas.notifications import MarkReadRequest, NotificationOut

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    limit: int = 50,
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Sequence[Notification]:
    stmt = select(Notification).where(Notification.user_id == current_user.id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    return db.scalars(stmt.order_by(Notification.created_at.desc()).limit(min(limit, 200))).all()


@router.post("/read")
def mark_read(
    payload: MarkReadRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = update(Notification).where(Notification.user_id == current_user.id, Notification.is_read.is_(False))
    if payload.ids is not None:
        stmt = stmt.where(Notification.id.in_(payload.ids))
    result = db.execute(stmt.values(is_read=True))
    commit(db)
    return {"updated": getattr(result, "rowcount", 0)}
