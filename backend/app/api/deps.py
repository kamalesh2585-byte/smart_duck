from fastapi import Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import PaginatedResponse


class PaginationParams:
    def __init__(self, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)) -> None:
        self.page = page
        self.page_size = page_size
        self.offset = (page - 1) * page_size


def paginate(db: Session, stmt, pagination: PaginationParams, serializer=lambda item: item) -> dict:
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    items = db.scalars(stmt.offset(pagination.offset).limit(pagination.page_size)).all()
    pages = (total + pagination.page_size - 1) // pagination.page_size
    return {
        "items": [serializer(item) for item in items],
        "total": total,
        "page": pagination.page,
        "page_size": pagination.page_size,
        "pages": pages,
    }


__all__ = ["Depends", "PaginationParams", "PaginatedResponse", "get_db", "paginate"]
