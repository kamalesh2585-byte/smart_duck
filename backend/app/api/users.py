from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import PaginationParams, paginate
from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.enums import UserRole
from app.models import User
from app.schemas.auth import UserOut
from app.schemas.notifications import AuditLogOut
from app.schemas.users import ProfileUpdate, UserCreate, UserUpdate
from app.services.auth import build_user_out
from app.services.users import create_user, list_users, update_own_profile, update_user

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    return build_user_out(db, current_user)


@router.patch("/me", response_model=UserOut)
def patch_me(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    return build_user_out(db, update_own_profile(db, current_user, payload))


@router.get("", response_model=dict)
def get_users(
    role: str | None = None,
    search: str | None = None,
    pagination: PaginationParams = Depends(),
    _actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> dict:
    return paginate(db, list_users(db, role=role, search=search), pagination, lambda u: build_user_out(db, u))


@router.post("", response_model=UserOut, status_code=201)
def post_user(
    payload: UserCreate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserOut:
    return build_user_out(db, create_user(db, payload, actor))


@router.patch("/{user_id}", response_model=UserOut)
def patch_user(
    user_id: int,
    payload: UserUpdate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserOut:
    return build_user_out(db, update_user(db, user_id, payload, actor))


@router.get("/audit-logs", response_model=list[AuditLogOut])
def get_audit_logs(
    limit: int = 100,
    _actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list:
    from sqlalchemy import select

    from app.models import AuditLog

    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(min(limit, 500))).all()
    return [
        AuditLogOut(
            id=row.id,
            actor_id=row.actor_id,
            actor_name=row.actor.full_name if row.actor else None,
            action=row.action,
            entity_type=row.entity_type,
            entity_id=row.entity_id,
            details=row.details,
            ip_address=row.ip_address,
            created_at=row.created_at,
        )
        for row in rows
    ]
