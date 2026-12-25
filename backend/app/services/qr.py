import base64
import io
from datetime import UTC, datetime, timedelta

import qrcode
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.db_utils import commit
from app.core.enums import (
    ActiveBookingStatuses,
    BookingStatus,
    OperationType,
    QRVerificationResult,
    UserRole,
)
from app.core.errors import APIError
from app.core.security import hash_qr_token
from app.core.timezone import get_zone, slot_bounds_utc
from app.models import Booking, QRVerificationRecord, User
from app.schemas.qr import QRCodeOut, QRVerifyOut, QRVerifyRequest
from app.services.audit import log_audit
from app.websocket.events import queue_event

CHECK_IN_EARLY_MINUTES = 120
CHECK_IN_LATE_MINUTES = 240


def _png_data_url(value: str) -> str:
    image = qrcode.QRCode(version=1, box_size=8, border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    image.add_data(value)
    image.make(fit=True)
    buffer = io.BytesIO()
    image.make_image(fill_color="#162333", back_color="white").save(buffer, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def _load_booking(db: Session, booking_id: int) -> Booking | None:
    return db.scalar(
        select(Booking)
        .where(Booking.id == booking_id)
        .options(
            selectinload(Booking.driver),
            selectinload(Booking.truck),
            selectinload(Booking.warehouse),
            selectinload(Booking.time_slot),
        )
    )


def get_qr_code(db: Session, booking: Booking, actor: User) -> QRCodeOut:
    if actor.role == UserRole.DRIVER.value and booking.driver_id != actor.id:
        raise APIError(403, "forbidden", "You can only access your own QR code")
    if booking.qr_token is None or booking.status in ActiveBookingStatuses.TERMINAL:
        raise APIError(409, "qr_unavailable", "No active QR code for this booking")
    _start_utc, end_utc = slot_bounds_utc(
        booking.time_slot.slot_date,
        booking.time_slot.start_time,
        booking.time_slot.end_time,
        booking.warehouse.timezone,
    )
    valid_until = end_utc + timedelta(minutes=CHECK_IN_LATE_MINUTES)
    if valid_until <= datetime.now(UTC):
        raise APIError(409, "qr_expired", "The QR code for this booking has expired")
    return QRCodeOut(
        booking_reference=booking.reference,
        token=booking.qr_token,
        image_data_url=_png_data_url(booking.qr_token),
        generated_at=datetime.now(UTC),
        valid_until=valid_until,
    )


def _booking_details(booking: Booking) -> dict:
    return {
        "booking_id": booking.id,
        "booking_reference": booking.reference,
        "driver_name": booking.driver.full_name,
        "truck_registration": booking.truck.registration_number,
        "truck_type": booking.truck.truck_type,
        "warehouse_id": booking.warehouse_id,
        "warehouse_name": booking.warehouse.name,
        "operation_type": OperationType(booking.operation_type),
        "goods_description": booking.goods_description,
        "slot_date": booking.time_slot.slot_date.isoformat(),
        "slot_start_time": booking.time_slot.start_time.strftime("%H:%M"),
        "checked_in_at": booking.checked_in_at,
    }


def verify_booking(db: Session, payload: QRVerifyRequest, scanned_by: User) -> QRVerifyOut:
    if scanned_by.role not in (UserRole.STAFF.value, UserRole.ADMIN.value):
        raise APIError(403, "forbidden", "Only warehouse staff or administrators can verify bookings")

    token = (payload.token or "").strip()
    reference = (payload.booking_reference or "").strip().upper()
    if not token and not reference:
        raise APIError(422, "validation_error", "Provide a QR token or booking reference")

    raw_lookup = token or reference
    token_hash = hash_qr_token(raw_lookup)
    booking: Booking | None = None
    if token:
        booking_id = db.scalar(select(Booking.id).where(Booking.qr_token_hash == token_hash))
        if booking_id is not None:
            booking = _load_booking(db, booking_id)
    if booking is None and reference:
        booking_id = db.scalar(select(Booking.id).where(Booking.reference == reference))
        if booking_id is not None:
            booking = _load_booking(db, booking_id)

    result: QRVerificationResult
    message: str
    details: dict = {}

    if booking is None:
        result, message = QRVerificationResult.INVALID, "Invalid QR code or booking reference."
    elif (
        scanned_by.role == UserRole.STAFF.value
        and scanned_by.staff_profile is not None
        and booking.warehouse_id != scanned_by.staff_profile.warehouse_id
    ):
        result, message = QRVerificationResult.INVALID, "This booking belongs to a different warehouse."
    elif booking.status in (BookingStatus.CANCELLED.value, BookingStatus.NO_SHOW.value):
        result, message = QRVerificationResult.CANCELLED, f"Booking {booking.reference} has been cancelled."
    elif booking.checked_in_at is not None or booking.status in (
        BookingStatus.CHECKED_IN.value,
        BookingStatus.WAITING.value,
        BookingStatus.DOCK_ASSIGNED.value,
        BookingStatus.IN_PROGRESS.value,
        BookingStatus.COMPLETED.value,
    ):
        result, message = QRVerificationResult.DUPLICATE, f"Booking {booking.reference} has already been checked in."
        details = _booking_details(booking)
    elif token and booking.qr_token_hash != token_hash:
        result, message = QRVerificationResult.INVALID, "QR token does not match this booking."
    else:
        start_utc, end_utc = slot_bounds_utc(
            booking.time_slot.slot_date,
            booking.time_slot.start_time,
            booking.time_slot.end_time,
            booking.warehouse.timezone,
        )
        now = datetime.now(UTC)
        earliest = start_utc - timedelta(minutes=CHECK_IN_EARLY_MINUTES)
        latest = end_utc + timedelta(minutes=CHECK_IN_LATE_MINUTES)
        if now < earliest or now > latest:
            result = QRVerificationResult.WRONG_TIME
            zone = get_zone(booking.warehouse.timezone)
            earliest_local = earliest.astimezone(zone)
            latest_local = latest.astimezone(zone)
            message = (
                f"Outside check-in window ({earliest_local.strftime('%d %b %H:%M')} "
                f"to {latest_local.strftime('%d %b %H:%M')} warehouse time)."
            )
            details = _booking_details(booking)
        else:
            result = QRVerificationResult.VALID
            message = f"Verified booking {booking.reference}. Ready for check-in."
            details = _booking_details(booking)

    db.add(
        QRVerificationRecord(
            booking_id=booking.id if booking else None,
            token_hash=token_hash,
            scanned_by_id=scanned_by.id,
            result=result.value,
            detail=message,
            scanned_at=datetime.now(UTC),
        )
    )
    log_audit(
        db,
        actor_id=scanned_by.id,
        action="qr.verified",
        entity_type="qr_verification",
        entity_id=booking.reference if booking else None,
        details={"result": result.value, "via": "token" if token else "reference"},
    )
    commit(db)
    queue_event(db, "qr:verified", {"warehouse_id": details.get("warehouse_id"), "result": result.value})

    return QRVerifyOut(result=result, message=message, **details)
