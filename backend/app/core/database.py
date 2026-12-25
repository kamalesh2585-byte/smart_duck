from collections.abc import AsyncGenerator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings
from app.websocket.events import flush_events


class Base(DeclarativeBase):
    pass


def _build_engine():
    settings = get_settings()
    return create_engine(
        settings.database_url,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        pool_recycle=1800,
        future=True,
    )


engine = _build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)


async def get_db() -> AsyncGenerator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        if db.info.get("committed"):
            await flush_events(db)
        db.close()
