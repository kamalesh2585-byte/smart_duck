from collections.abc import Sequence

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user, require_roles
from app.core.enums import AssignmentStatus, DockStatus, UserRole
from app.core.errors import APIError
from app.models import Booking, Dock, DockAssignment, DockMaintenance, Truck, User
from app.schemas.docks import (
    DockAssignmentOut,
    DockCreate,
    DockMaintenanceCreate,
    DockMaintenanceOut,
    DockOut,
    DockUpdate,
    ManualAssignmentRequest,
)
from app.services.audit import log_audit
from app.services.operations import assign_dock_manually
from app.websocket.events import queue_event

router = APIRouter(prefix="/api/docks", tags=["docks"])


def _dock_out(db: Session, dock: Dock) -> DockOut:
    assignment = db.scalar(
        select(DockAssignment).where(
            DockAssignment.dock_id == dock.id,
            DockAssignment.status == AssignmentStatus.ACTIVE.value,
        )
    )
    ref = None
    reg = None
    if assignment is not None:
        booking = db.scalar(
            select(Booking)
            .where(Booking.id == assignment.booking_id)
            .options(selectinload(Booking.truck))
        )
        if booking:
            ref = booking.reference
            reg = booking.truck.registration_number
    return DockOut(
        id=dock.id,
        warehouse_id=dock.warehouse_id,
        dock_number=dock.dock_number,
        dock_type=dock.dock_type,
        supported_truck_types=dock.supported_truck_types,
        max_capacity_kg=dock.max_capacity_kg,
        supports_loading=dock.supports_loading,
        supports_unloading=dock.supports_unloading,
        status=DockStatus(dock.status),
        notes=dock.notes,
        current_booking_reference=ref,
        current_truck_registration=reg,
        created_at=dock.created_at,
    )


@router.get("", response_model=list[DockOut])
def list_docks(
    warehouse_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DockOut]:
    stmt = select(Dock).order_by(Dock.warehouse_id, Dock.dock_number)
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile:
        warehouse_id = current_user.staff_profile.warehouse_id
    if warehouse_id is not None:
        stmt = stmt.where(Dock.warehouse_id == warehouse_id)
    return [_dock_out(db, d) for d in db.scalars(stmt).all()]


@router.post("", response_model=DockOut, status_code=201)
def create_dock(
    payload: DockCreate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> DockOut:
    if db.scalar(
        select(Dock.id).where(Dock.warehouse_id == payload.warehouse_id, Dock.dock_number == payload.dock_number)
    ) is not None:
        raise APIError(409, "dock_exists", "A dock with this number already exists in the warehouse")
    dock = Dock(**payload.model_dump())
    db.add(dock)
    db.flush()
    log_audit(db, actor_id=actor.id, action="dock.created", entity_type="dock", entity_id=dock.id)
    commit(db)
    return _dock_out(db, dock)


@router.patch("/{dock_id}", response_model=DockOut)
def update_dock(
    dock_id: int,
    payload: DockUpdate,
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
    db: Session = Depends(get_db),
) -> DockOut:
    dock = db.get(Dock, dock_id)
    if dock is None:
        raise APIError(404, "dock_not_found", "Dock not found")
    if actor.role == UserRole.STAFF.value and actor.staff_profile and dock.warehouse_id != actor.staff_profile.warehouse_id:
        raise APIError(403, "forbidden", "This dock belongs to another warehouse")
    data = payload.model_dump(exclude_unset=True)
    if "status" in data:
        status = data["status"]
        active = db.scalar(
            select(DockAssignment.id).where(
                DockAssignment.dock_id == dock_id,
                DockAssignment.status == AssignmentStatus.ACTIVE.value,
            )
        )
        if active is not None and status in (DockStatus.MAINTENANCE.value, DockStatus.DISABLED.value):
            raise APIError(409, "dock_in_use", "Release the active assignment before disabling this dock")
        data["status"] = status.value if hasattr(status, "value") else status
    for field, value in data.items():
        setattr(dock, field, value)
    log_audit(
        db,
        actor_id=actor.id,
        action="dock.updated",
        entity_type="dock",
        entity_id=dock.id,
        details={"fields": list(data.keys())},
    )
    commit(db)
    queue_event(db, "dock:updated", {"warehouse_id": dock.warehouse_id, "dock_id": dock.id})
    return _dock_out(db, dock)


@router.get("/assignments", response_model=list[DockAssignmentOut])
def list_assignments(
    warehouse_id: int | None = None,
    active_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DockAssignmentOut]:
    stmt = (
        select(DockAssignment)
        .join(Booking, Booking.id == DockAssignment.booking_id)
        .join(Dock, Dock.id == DockAssignment.dock_id)
        .join(Truck, Truck.id == Booking.truck_id)
        .order_by(DockAssignment.assigned_at.desc())
    )
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile:
        warehouse_id = current_user.staff_profile.warehouse_id
    if warehouse_id is not None:
        stmt = stmt.where(DockAssignment.warehouse_id == warehouse_id)
    if active_only:
        stmt = stmt.where(DockAssignment.status == AssignmentStatus.ACTIVE.value)
    rows = db.execute(
        stmt.with_only_columns(
            DockAssignment,
            Booking.reference,
            Truck.registration_number,
            Dock.dock_number,
        )
    ).all()
    return [
        DockAssignmentOut(
            id=a.id,
            booking_id=a.booking_id,
            booking_reference=ref,
            truck_registration=reg,
            dock_id=a.dock_id,
            dock_number=number,
            warehouse_id=a.warehouse_id,
            status=a.status,
            is_override=a.is_override,
            assigned_at=a.assigned_at,
            released_at=a.released_at,
        )
        for a, ref, reg, number in rows
    ]


@router.post("/assignments", response_model=DockAssignmentOut, status_code=201)
def manual_assignment(
    payload: ManualAssignmentRequest,
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
    db: Session = Depends(get_db),
) -> DockAssignmentOut:
    assignment = assign_dock_manually(db, payload.booking_id, payload.dock_id, actor, payload.reason)
    booking = db.get(Booking, assignment.booking_id)
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    truck = db.get(Truck, booking.truck_id)
    dock = db.get(Dock, assignment.dock_id)
    if truck is None or dock is None:
        raise APIError(404, "assignment_incomplete", "Truck or dock for this assignment is unavailable")
    return DockAssignmentOut(
        id=assignment.id,
        booking_id=assignment.booking_id,
        booking_reference=booking.reference,
        truck_registration=truck.registration_number,
        dock_id=assignment.dock_id,
        dock_number=dock.dock_number,
        warehouse_id=assignment.warehouse_id,
        status=assignment.status,
        is_override=assignment.is_override,
        assigned_at=assignment.assigned_at,
        released_at=assignment.released_at,
    )


@router.get("/maintenances", response_model=list[DockMaintenanceOut])
def list_maintenances(
    warehouse_id: int | None = None,
    _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
    db: Session = Depends(get_db),
) -> Sequence[DockMaintenance]:
    stmt = select(DockMaintenance).join(Dock, Dock.id == DockMaintenance.dock_id)
    if warehouse_id is not None:
        stmt = stmt.where(Dock.warehouse_id == warehouse_id)
    return db.scalars(stmt.order_by(DockMaintenance.start_at.desc())).all()


@router.post("/maintenances", response_model=DockMaintenanceOut, status_code=201)
def create_maintenance(
    payload: DockMaintenanceCreate,
    actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> DockMaintenance:
    if payload.end_at <= payload.start_at:
        raise APIError(422, "validation_error", "Maintenance end time must be after start time")
    dock = db.get(Dock, payload.dock_id)
    if dock is None:
        raise APIError(404, "dock_not_found", "Dock not found")
    active = db.scalar(
        select(DockAssignment.id).where(
            DockAssignment.dock_id == dock.id,
            DockAssignment.status == AssignmentStatus.ACTIVE.value,
        )
    )
    if active is not None:
        raise APIError(409, "dock_in_use", "Cannot schedule maintenance on an occupied dock")
    record = DockMaintenance(
        dock_id=dock.id,
        start_at=payload.start_at,
        end_at=payload.end_at,
        reason=payload.reason.strip(),
        created_by_id=actor.id,
    )
    db.add(record)
    dock.status = DockStatus.MAINTENANCE.value
    log_audit(db, actor_id=actor.id, action="dock.maintenance_scheduled", entity_type="dock", entity_id=dock.id)
    commit(db)
    queue_event(db, "dock:updated", {"warehouse_id": dock.warehouse_id, "dock_id": dock.id})
    return record
