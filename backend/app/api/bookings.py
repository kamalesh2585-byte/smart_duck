from datetime import UTC, date, datetime, time

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import PaginationParams, paginate
from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user, require_roles
from app.core.enums import BookingStatus, UserRole
from app.core.errors import APIError
from app.models import Booking, User
from app.schemas.bookings import BookingCancelRequest, BookingCreate, BookingOut, BookingStatusUpdate
from app.schemas.qr import QRCodeOut
from app.services.audit import log_audit
from app.services.booking import (
    build_booking_out,
    cancel_booking,
    create_booking,
    get_queue_info_map,
    load_booking,
    query_bookings,
)
from app.services.operations import mark_no_show
from app.services.qr import get_qr_code
from app.websocket.events import queue_event

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


def _assert_access(user: User, booking: Booking) -> None:
    if user.role == UserRole.DRIVER.value and booking.driver_id != user.id:
        raise APIError(403, "forbidden", "You can only access your own bookings")
    if user.role == UserRole.STAFF.value and user.staff_profile and booking.warehouse_id != user.staff_profile.warehouse_id:
        raise APIError(403, "forbidden", "This booking belongs to another warehouse")


@router.get("", response_model=dict)
def list_bookings(
    warehouse_id: int | None = None,
    status: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = None,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    driver_id = current_user.id if current_user.role == UserRole.DRIVER.value else None
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile:
        warehouse_id = current_user.staff_profile.warehouse_id
    start_dt = datetime.combine(date_from, time.min, tzinfo=UTC) if date_from else None
    end_dt = datetime.combine(date_to, time.max, tzinfo=UTC) if date_to else None
    stmt = query_bookings(
        db,
        driver_id=driver_id,
        warehouse_id=warehouse_id,
        status=status,
        date_from=start_dt,
        date_to=end_dt,
        search=search,
    )
    info = get_queue_info_map(db, warehouse_id)
    return paginate(db, stmt, pagination, lambda b: build_booking_out(db, b, info))


@router.post("", response_model=BookingOut, status_code=201)
def post_booking(
    payload: BookingCreate,
    current_user: User = Depends(require_roles(UserRole.DRIVER)),
    db: Session = Depends(get_db),
) -> BookingOut:
    booking = create_booking(db, current_user, payload)
    return build_booking_out(db, load_booking(db, booking.id))


@router.get("/{booking_id}", response_model=BookingOut)
def get_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingOut:
    booking = load_booking(db, booking_id)
    _assert_access(current_user, booking)
    info = get_queue_info_map(db, booking.warehouse_id)
    return build_booking_out(db, booking, info)


@router.post("/{booking_id}/cancel", response_model=BookingOut)
def cancel(
    booking_id: int,
    payload: BookingCancelRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingOut:
    booking = load_booking(db, booking_id)
    _assert_access(current_user, booking)
    cancelled = cancel_booking(db, booking, actor=current_user, reason=payload.reason if payload else None)
    return build_booking_out(db, load_booking(db, cancelled.id))


@router.get("/{booking_id}/qr", response_model=QRCodeOut)
def booking_qr(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QRCodeOut:
    booking = load_booking(db, booking_id)
    _assert_access(current_user, booking)
    return get_qr_code(db, booking, current_user)


@router.post("/{booking_id}/status", response_model=BookingOut)
def update_status(
    booking_id: int,
    payload: BookingStatusUpdate,
    actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> BookingOut:
    booking = load_booking(db, booking_id)
    if actor.role == UserRole.STAFF.value and actor.staff_profile and booking.warehouse_id != actor.staff_profile.warehouse_id:
        raise APIError(403, "forbidden", "This booking belongs to another warehouse")
    if payload.status == BookingStatus.CANCELLED:
        cancel_booking(db, booking, actor=actor, reason=payload.reason)
    elif payload.status == BookingStatus.NO_SHOW:
        mark_no_show(db, booking_id, actor, reason=payload.reason)
    else:
        allowed = {
            BookingStatus.PENDING: {BookingStatus.CONFIRMED, BookingStatus.CANCELLED, BookingStatus.NO_SHOW},
            BookingStatus.CONFIRMED: {BookingStatus.ARRIVED, BookingStatus.CANCELLED, BookingStatus.NO_SHOW},
            BookingStatus.ARRIVED: {BookingStatus.CHECKED_IN, BookingStatus.CANCELLED, BookingStatus.NO_SHOW},
        }
        if payload.status not in allowed.get(BookingStatus(booking.status), set()):
            raise APIError(409, "invalid_status_transition", f"Cannot change status from {booking.status} to {payload.status.value}")
        previous = booking.status
        booking.status = payload.status.value
        log_audit(
            db,
            actor_id=actor.id,
            action="booking.status_updated",
            entity_type="booking",
            entity_id=booking.id,
            details={"from": previous, "to": payload.status.value, "reason": payload.reason},
        )
        commit(db)
        queue_event(db, "booking:updated", {"warehouse_id": booking.warehouse_id, "booking_id": booking.id})
    return build_booking_out(db, load_booking(db, booking_id))
