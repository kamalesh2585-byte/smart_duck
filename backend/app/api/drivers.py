from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.enums import UserRole
from app.models import Booking, User
from app.schemas.auth import UserOut
from app.services.auth import build_user_out

router = APIRouter(prefix="/api/drivers", tags=["drivers"])


@router.get("/me", response_model=UserOut)
def get_driver_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    return build_user_out(db, current_user)


@router.get("")
def list_drivers(
    _actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[dict]:
    rows = db.execute(
        select(User.id, User.full_name, User.email, User.phone)
        .where(User.role == UserRole.DRIVER.value, User.is_active.is_(True))
        .order_by(User.full_name)
    ).all()
    booking_counts = dict(
        db.execute(
            select(Booking.driver_id, func.count(Booking.id)).group_by(Booking.driver_id)
        ).all()
    )
    return [
        {
            "id": row.id,
            "full_name": row.full_name,
            "email": row.email,
            "phone": row.phone,
            "total_bookings": booking_counts.get(row.id, 0),
        }
        for row in rows
    ]
