from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import PaginationParams, paginate
from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.enums import OperationStatus, OperationType, UserRole
from app.core.errors import APIError
from app.models import Booking, Dock, DockAssignment, Operation, User
from app.schemas.operations import OperationCompleteRequest, OperationOut, OperationStartRequest
from app.services.operations import check_in_booking, complete_operation, start_operation

router = APIRouter(prefix="/api/operations", tags=["operations"])


def _operation_out(db: Session, op: Operation) -> OperationOut:
    booking = db.scalar(
        select(Booking)
        .where(Booking.id == op.booking_id)
        .options(selectinload(Booking.truck))
    )
    if booking is None:
        raise APIError(404, "booking_not_found", "Booking not found")
    assignment = db.get(DockAssignment, op.dock_assignment_id)
    dock = db.get(Dock, assignment.dock_id) if assignment else None
    return OperationOut(
        id=op.id,
        booking_id=op.booking_id,
        booking_reference=booking.reference,
        truck_registration=booking.truck.registration_number,
        dock_id=dock.id if dock else 0,
        dock_number=dock.dock_number if dock else "",
        warehouse_id=op.warehouse_id,
        operation_type=OperationType(op.operation_type),
        status=OperationStatus(op.status),
        started_at=op.started_at,
        completed_at=op.completed_at,
        duration_minutes=op.duration_minutes,
        notes=op.notes,
    )


@router.get("", response_model=dict)
def list_operations(
    warehouse_id: int | None = None,
    status: str | None = None,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Operation)
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile:
        warehouse_id = current_user.staff_profile.warehouse_id
    if warehouse_id is not None:
        stmt = stmt.where(Operation.warehouse_id == warehouse_id)
    if status:
        stmt = stmt.where(Operation.status == status)
    stmt = stmt.order_by(Operation.created_at.desc(), Operation.id.desc())
    return paginate(db, stmt, pagination, lambda op: _operation_out(db, op))


@router.post("/{booking_id}/check-in", response_model=dict)
def check_in(
    booking_id: int,
    actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> dict:
    booking = check_in_booking(db, booking_id, actor)
    return {"booking_id": booking.id, "status": booking.status, "checked_in_at": booking.checked_in_at}


@router.post("/{booking_id}/start", response_model=OperationOut)
def start(
    booking_id: int,
    payload: OperationStartRequest | None = None,
    actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> OperationOut:
    op = start_operation(db, booking_id, actor, notes=payload.notes if payload else None)
    return _operation_out(db, op)


@router.post("/{booking_id}/complete", response_model=OperationOut)
def complete(
    booking_id: int,
    payload: OperationCompleteRequest | None = None,
    actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> OperationOut:
    op = complete_operation(
        db,
        booking_id,
        actor,
        notes=payload.notes if payload else None,
        duration_minutes=payload.duration_minutes if payload else None,
    )
    return _operation_out(db, op)
