from collections.abc import Sequence

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user
from app.core.enums import UserRole
from app.core.errors import APIError
from app.models import Truck, User
from app.schemas.trucks import TruckCreate, TruckOut, TruckUpdate
from app.services.audit import log_audit

router = APIRouter(prefix="/api/trucks", tags=["trucks"])


@router.get("", response_model=list[TruckOut])
def list_trucks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Sequence[Truck]:
    stmt = select(Truck).where(Truck.is_active.is_(True)).order_by(Truck.registration_number)
    if current_user.role == UserRole.DRIVER.value:
        stmt = stmt.where(Truck.driver_id == current_user.id)
    return db.scalars(stmt).all()


@router.post("", response_model=TruckOut, status_code=201)
def create_truck(
    payload: TruckCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Truck:
    registration = payload.registration_number.upper().strip()
    existing = db.scalar(select(Truck).where(Truck.registration_number == registration))
    if existing is not None:
        raise APIError(409, "truck_exists", "This registration number is already registered")
    truck = Truck(
        driver_id=current_user.id,
        registration_number=registration,
        truck_type=payload.truck_type.strip(),
        capacity_kg=payload.capacity_kg,
    )
    db.add(truck)
    db.flush()
    log_audit(
        db,
        actor_id=current_user.id,
        action="truck.created",
        entity_type="truck",
        entity_id=truck.id,
        details={"registration": registration},
    )
    commit(db)
    return truck


@router.patch("/{truck_id}", response_model=TruckOut)
def update_truck(
    truck_id: int,
    payload: TruckUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Truck:
    truck = db.get(Truck, truck_id)
    if truck is None:
        raise APIError(404, "truck_not_found", "Truck not found")
    if current_user.role == UserRole.DRIVER.value and truck.driver_id != current_user.id:
        raise APIError(403, "forbidden", "You can only edit your own trucks")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(truck, field, value)
    log_audit(db, actor_id=current_user.id, action="truck.updated", entity_type="truck", entity_id=truck.id)
    commit(db)
    return truck
