import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api import (
    analytics,
    auth,
    bookings,
    docks,
    drivers,
    notifications,
    operations,
    qr,
    queue,
    slots,
    trucks,
    users,
    warehouses,
)
from app.core.config import get_settings
from app.core.database import Base, engine
from app.core.errors import register_exception_handlers
from app.websocket.routes import router as websocket_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.getenv("AUTO_CREATE_TABLES", "false").lower() == "true":
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables created")
    yield
    engine.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Slot booking, dock allocation, live queue and QR check-in platform for warehouse operations.",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=4)
    register_exception_handlers(app)

    for module in (
        auth,
        users,
        drivers,
        trucks,
        warehouses,
        slots,
        bookings,
        docks,
        queue,
        qr,
        operations,
        analytics,
        notifications,
    ):
        app.include_router(module.router)

    app.include_router(websocket_router)

    @app.get("/health", tags=["health"])
    def health() -> dict:
        return {"status": "ok", "service": "smart-warehouse-api"}

    return app


app = create_app()
