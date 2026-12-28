from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.deps import require_roles
from app.core.enums import UserRole
from app.core.timezone import local_to_utc, warehouse_now
from app.models import Booking, User, Warehouse
from app.schemas.analytics import AnalyticsReport, OverviewMetrics
from app.services.analytics import get_analytics_report, get_overview_metrics
from app.services.pdf_report import report_to_pdf

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview", response_model=OverviewMetrics)
def overview(
    warehouse_id: int | None = None,
    day: date | None = None,
    _actor: User = Depends(require_roles(UserRole.STAFF, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> OverviewMetrics:
    if _actor.role == UserRole.STAFF.value and _actor.staff_profile:
        warehouse_id = _actor.staff_profile.warehouse_id
    return get_overview_metrics(db, warehouse_id, day)


@router.get("/report", response_model=AnalyticsReport)
def report(
    start_date: date | None = None,
    end_date: date | None = None,
    warehouse_id: int | None = None,
    _actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AnalyticsReport:
    warehouse = db.get(Warehouse, warehouse_id) if warehouse_id else db.scalar(select(Warehouse).order_by(Warehouse.id))
    today = warehouse_now(warehouse).date() if warehouse else date.today()
    return get_analytics_report(db, start_date or today - timedelta(days=6), end_date or today, warehouse_id)


@router.get("/report.pdf")
def report_pdf(
    start_date: date | None = None,
    end_date: date | None = None,
    warehouse_id: int | None = None,
    _actor: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> Response:
    warehouse = db.get(Warehouse, warehouse_id) if warehouse_id else db.scalar(select(Warehouse).order_by(Warehouse.id))
    today = warehouse_now(warehouse).date() if warehouse else date.today()
    start = start_date or today - timedelta(days=6)
    end = end_date or today
    data = get_analytics_report(db, start, end, warehouse_id)
    start_dt = local_to_utc(datetime.combine(start, time.min), warehouse.timezone if warehouse else "UTC")
    end_dt = local_to_utc(datetime.combine(end + timedelta(days=1), time.min), warehouse.timezone if warehouse else "UTC")
    conditions = [Booking.created_at >= start_dt, Booking.created_at < end_dt]
    if warehouse:
        conditions.append(Booking.warehouse_id == warehouse.id)
    bookings = db.scalars(
        select(Booking)
        .where(*conditions)
        .options(selectinload(Booking.truck), selectinload(Booking.time_slot))
        .order_by(Booking.created_at.desc())
    ).all()
    content = report_to_pdf(data, bookings)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="warehouse-report-{start}-to-{end}.pdf"'},
    )
