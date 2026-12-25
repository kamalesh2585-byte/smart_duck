from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.db_utils import commit
from app.core.enums import UserRole
from app.core.errors import APIError
from app.core.security import hash_password
from app.models import DriverProfile, User
from app.schemas.users import UserCreate, UserUpdate
from app.services.audit import log_audit
from app.services.auth import ensure_staff_profile


def get_user_or_404(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise APIError(404, "user_not_found", "User not found")
    return user


def create_user(db: Session, payload: UserCreate, actor: User) -> User:
    email = payload.email.lower().strip()
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise APIError(409, "email_exists", "An account with this email already exists")
    if payload.role == UserRole.STAFF and (payload.warehouse_id is None or not payload.employee_code):
        raise APIError(422, "validation_error", "Staff accounts require a warehouse and employee code")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role.value,
        is_active=True,
    )
    db.add(user)
    db.flush()
    if payload.role == UserRole.DRIVER:
        db.add(DriverProfile(user_id=user.id, license_number=payload.license_number))
    elif payload.role == UserRole.STAFF:
        assert payload.warehouse_id is not None and payload.employee_code is not None
        ensure_staff_profile(db, user.id, payload.warehouse_id, payload.employee_code)
    log_audit(
        db,
        actor_id=actor.id,
        action="user.created",
        entity_type="user",
        entity_id=user.id,
        details={"role": user.role, "email": user.email},
    )
    commit(db)
    return user


def update_user(db: Session, user_id: int, payload: UserUpdate, actor: User) -> User:
    user = get_user_or_404(db, user_id)
    data = payload.model_dump(exclude_unset=True)
    password = data.pop("password", None)
    if password:
        user.password_hash = hash_password(password)
    if "warehouse_id" in data:
        if user.role != UserRole.STAFF.value:
            raise APIError(422, "validation_error", "warehouse_id applies only to staff accounts")
        code = data.pop("employee_code", None) or (
            user.staff_profile.employee_code if user.staff_profile else f"EMP-{user.id}"
        )
        ensure_staff_profile(db, user.id, data.pop("warehouse_id"), code)
    if "employee_code" in data and user.staff_profile is not None:
        user.staff_profile.employee_code = data.pop("employee_code")
    if "license_number" in data:
        if user.driver_profile is not None:
            user.driver_profile.license_number = data.pop("license_number")
        else:
            data.pop("license_number", None)
    for field, value in data.items():
        setattr(user, field, value)
    log_audit(
        db,
        actor_id=actor.id,
        action="user.updated",
        entity_type="user",
        entity_id=user.id,
        details={"fields": list(payload.model_dump(exclude_unset=True).keys())},
    )
    commit(db)
    return user


def update_own_profile(db: Session, user: User, payload) -> User:
    data = payload.model_dump(exclude_unset=True)
    password = data.pop("password", None)
    if password:
        user.password_hash = hash_password(password)
    if "license_number" in data and user.driver_profile is not None:
        user.driver_profile.license_number = data.pop("license_number")
    else:
        data.pop("license_number", None)
    for field, value in data.items():
        setattr(user, field, value)
    log_audit(db, actor_id=user.id, action="user.profile_updated", entity_type="user", entity_id=user.id)
    commit(db)
    return user


def list_users(db: Session, role: str | None = None, search: str | None = None):
    stmt = select(User).options(selectinload(User.driver_profile), selectinload(User.staff_profile))
    if role:
        stmt = stmt.where(User.role == role)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(or_(User.full_name.ilike(pattern), User.email.ilike(pattern)))
    return stmt.order_by(User.created_at.desc(), User.id.desc())
