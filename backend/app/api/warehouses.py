from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user, require_roles
from app.core.enums import UserRole
from app.core.errors import APIError
from app.core.timezone import get_zone
from app.models import SlotConfiguration, User, Warehouse
from app.schemas.warehouse import (
    SlotConfigurationOut,
    SlotConfigurationUpdate,
    WarehouseCreate,
    WarehouseOut,
    WarehouseUpdate,
)
from app.services.audit import log_audit

router = APIRouter(prefix="/api/warehouses", tags=["warehouses"])


def _warehouse_out(db: Session, warehouse: Warehouse) -> WarehouseOut:
    config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse.id))
    return WarehouseOut(
        id=warehouse.id,
        name=warehouse.name,
        code=warehouse.code,
        address=warehouse.address,
        timezone=warehouse.timezone,
        opening_time=warehouse.opening_time,
        closing_time=warehouse.closing_time,
        operating_days=warehouse.operating_days,
        is_active=warehouse.is_active,
        created_at=warehouse.created_at,
        slot_configuration=SlotConfigurationOut.model_validate(config) if config else None,
    )


@router.get("", response_model=list[WarehouseOut])
def list_warehouses(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[WarehouseOut]:
    stmt = select(Warehouse).options(selectinload(Warehouse.slot_configuration)).order_by(Warehouse.id)
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile is not None:
        stmt = stmt.where(Warehouse.id == current_user.staff_profile.warehouse_id)
    return [_warehouse_out(db, w) for w in db.scalars(stmt).all()]


@router.post("", response_model=WarehouseOut, status_code=201)
def create_warehouse(
    payload: WarehouseCreate,
    _actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> WarehouseOut:
    get_zone(payload.timezone)
    if db.scalar(select(Warehouse.id).where(Warehouse.code == payload.code.upper())) is not None:
        raise APIError(409, "warehouse_exists", "Warehouse code already exists")
    warehouse = Warehouse(
        name=payload.name.strip(),
        code=payload.code.upper().strip(),
        address=payload.address.strip(),
        timezone=payload.timezone,
        opening_time=payload.opening_time,
        closing_time=payload.closing_time,
        operating_days=payload.operating_days,
    )
    db.add(warehouse)
    db.flush()
    db.add(
        SlotConfiguration(
            warehouse_id=warehouse.id,
            slot_duration_minutes=payload.slot_duration_minutes,
            default_capacity=payload.default_capacity,
            advance_booking_days=payload.advance_booking_days,
            default_loading_minutes=payload.default_loading_minutes,
            default_unloading_minutes=payload.default_unloading_minutes,
        )
    )
    log_audit(db, actor_id=_actor.id, action="warehouse.created", entity_type="warehouse", entity_id=warehouse.id)
    commit(db)
    return _warehouse_out(db, warehouse)


@router.patch("/{warehouse_id}", response_model=WarehouseOut)
def update_warehouse(
    warehouse_id: int,
    payload: WarehouseUpdate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> WarehouseOut:
    warehouse = db.get(Warehouse, warehouse_id)
    if warehouse is None:
        raise APIError(404, "warehouse_not_found", "Warehouse not found")
    data = payload.model_dump(exclude_unset=True)
    if "timezone" in data and data["timezone"]:
        get_zone(data["timezone"])
    for field, value in data.items():
        setattr(warehouse, field, value)
    log_audit(db, actor_id=actor.id, action="warehouse.updated", entity_type="warehouse", entity_id=warehouse.id)
    commit(db)
    return _warehouse_out(db, warehouse)


@router.patch("/{warehouse_id}/slot-configuration", response_model=SlotConfigurationOut)
def update_slot_configuration(
    warehouse_id: int,
    payload: SlotConfigurationUpdate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> SlotConfiguration:
    config = db.scalar(select(SlotConfiguration).where(SlotConfiguration.warehouse_id == warehouse_id))
    if config is None:
        config = SlotConfiguration(warehouse_id=warehouse_id)
        db.add(config)
        db.flush()
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(config, field, value)
    log_audit(
        db,
        actor_id=actor.id,
        action="slot_configuration.updated",
        entity_type="warehouse",
        entity_id=warehouse_id,
        details=payload.model_dump(exclude_unset=True),
    )
    commit(db)
    return config
