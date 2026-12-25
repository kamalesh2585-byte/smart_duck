from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.errors import APIError
from app.core.timezone import warehouse_now
from app.models import User, Warehouse
from app.schemas.slots import DailyAvailabilityOut
from app.services.slots import get_availability

router = APIRouter(prefix="/api/slots", tags=["slots"])


@router.get("/availability", response_model=list[DailyAvailabilityOut])
def availability(
    warehouse_id: int,
    start_date: date | None = None,
    days: int = 7,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DailyAvailabilityOut]:
    if days < 1 or days > 90:
        raise APIError(422, "validation_error", "days must be between 1 and 90")
    warehouse = db.get(Warehouse, warehouse_id)
    if warehouse is None or not warehouse.is_active:
        raise APIError(404, "warehouse_not_found", "Warehouse not found")
    if current_user.role == "staff" and current_user.staff_profile and current_user.staff_profile.warehouse_id != warehouse.id:
        raise APIError(403, "forbidden", "Staff can only view their assigned warehouse")
    local_today = warehouse_now(warehouse).date()
    start = max(start_date or local_today, local_today)
    return get_availability(db, warehouse, start, start + timedelta(days=days - 1))
