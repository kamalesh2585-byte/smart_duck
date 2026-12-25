from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.db_utils import commit
from app.core.enums import UserRole
from app.core.errors import APIError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)
from app.models import DriverProfile, StaffProfile, User
from app.schemas.auth import RegisterRequest, TokenResponse, UserOut
from app.services.audit import log_audit


def build_user_out(db: Session, user: User) -> UserOut:
    user = db.scalar(
        select(User)
        .where(User.id == user.id)
        .options(selectinload(User.driver_profile), selectinload(User.staff_profile))
    ) or user
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=UserRole(user.role),
        is_active=user.is_active,
        last_login_at=user.last_login_at,
        warehouse_id=user.staff_profile.warehouse_id if user.staff_profile else None,
        license_number=user.driver_profile.license_number if user.driver_profile else None,
    )


def issue_tokens(db: Session, user: User) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(str(user.id), user.role),
        refresh_token=create_refresh_token(str(user.id), user.role),
        user=build_user_out(db, user),
    )


def register_driver(db: Session, payload: RegisterRequest) -> TokenResponse:
    email = payload.email.lower().strip()
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise APIError(409, "email_exists", "An account with this email already exists")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.DRIVER.value,
        is_active=True,
    )
    db.add(user)
    db.flush()
    db.add(DriverProfile(user_id=user.id, license_number=payload.license_number))
    log_audit(db, actor_id=user.id, action="auth.registered", entity_type="user", entity_id=user.id)
    commit(db)
    return issue_tokens(db, user)


def authenticate(db: Session, email: str, password: str) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == email.lower().strip()))
    if user is None or not verify_password(password, user.password_hash):
        raise APIError(401, "invalid_credentials", "Invalid email or password")
    if not user.is_active:
        raise APIError(403, "account_disabled", "This account has been disabled")
    user.last_login_at = datetime.now(UTC)
    log_audit(db, actor_id=user.id, action="auth.login", entity_type="user", entity_id=user.id)
    commit(db)
    return issue_tokens(db, user)


def refresh_session(db: Session, refresh_token: str) -> TokenResponse:
    from app.core.security import decode_token

    try:
        payload = decode_token(refresh_token, "refresh")
    except ValueError as exc:
        raise APIError(401, "unauthorized", str(exc)) from exc
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise APIError(401, "unauthorized", "User account is unavailable")
    return issue_tokens(db, user)


def ensure_staff_profile(db: Session, user_id: int, warehouse_id: int, employee_code: str) -> StaffProfile:
    profile = db.scalar(select(StaffProfile).where(StaffProfile.user_id == user_id))
    if profile is None:
        profile = StaffProfile(user_id=user_id, warehouse_id=warehouse_id, employee_code=employee_code)
        db.add(profile)
    else:
        profile.warehouse_id = warehouse_id
        profile.employee_code = employee_code
    db.flush()
    return profile
