from fastapi import Query
from pydantic import BaseModel, ConfigDict
from typing import TypeVar, Generic


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)




T = TypeVar("T")

class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int


class PaginationParams:
    def __init__(self, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)) -> None:
        self.page = page
        self.page_size = page_size
        self.offset = (page - 1) * page_size
