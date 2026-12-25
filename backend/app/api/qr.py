from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import PaginationParams
from app.core.database import get_db
from app.core.deps import require_roles
from app.core.enums import UserRole
from app.core.rate_limit import rate_limit
from app.models import QRVerificationRecord, User
from app.schemas.qr import QRVerificationRecordOut, QRVerifyOut, QRVerifyRequest
from app.services.qr import verify_booking

router = APIRouter(prefix="/api/qr", tags=["qr"])


@router.post("/verify", response_model=QRVerifyOut)
def verify(
    payload: QRVerifyRequest,
    scanned_by: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
    _limit: None = Depends(rate_limit("qr_verify", max_requests=60)),
) -> QRVerifyOut:
    return verify_booking(db, payload, scanned_by)


@router.get("/verifications", response_model=dict)
def verification_history(
    pagination: PaginationParams = Depends(),
    _actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> dict:
    from sqlalchemy import func, select

    from app.models import Booking

    stmt = (
        select(QRVerificationRecord, Booking.reference, User.full_name)
        .outerjoin(Booking, Booking.id == QRVerificationRecord.booking_id)
        .join(User, User.id == QRVerificationRecord.scanned_by_id)
        .order_by(QRVerificationRecord.scanned_at.desc())
    )
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    rows = db.execute(stmt.offset(pagination.offset).limit(pagination.page_size)).all()
    pages = (total + pagination.page_size - 1) // pagination.page_size
    return {
        "items": [
            QRVerificationRecordOut(
                id=record.id,
                booking_id=record.booking_id,
                booking_reference=ref,
                result=record.result,
                detail=record.detail,
                scanned_by_name=name,
                scanned_at=record.scanned_at,
            )
            for record, ref, name in rows
        ],
        "total": total,
        "page": pagination.page,
        "page_size": pagination.page_size,
        "pages": pages,
    }
