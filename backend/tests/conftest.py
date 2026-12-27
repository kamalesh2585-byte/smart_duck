import os
from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo

os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-at-least-32-characters-long")
os.environ.setdefault("ENVIRONMENT", "test")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.security import generate_qr_token, hash_password, hash_qr_token  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (  # noqa: E402
    Booking,
    Dock,
    DriverProfile,
    SlotConfiguration,
    StaffProfile,
    TimeSlot,
    Truck,
    User,
    Warehouse,
)
from app.seed import DEMO_PASSWORD, seed  # noqa: E402


@pytest.fixture(autouse=True)
def reset_db():
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE " + ", ".join(f'"{t}"' for t in reversed(list(Base.metadata.tables.keys()))) + " RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture
def db() -> Session:
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client() -> TestClient:
    with TestClient(app) as c:
        yield c


@pytest.fixture
def demo(client: TestClient, db: Session) -> dict:
    result = seed(db)
    assert result["seeded"] is True
    return result


def login(client: TestClient, email: str, password: str = DEMO_PASSWORD) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def create_mini_warehouse(
    db: Session,
    *,
    code: str = "TEST-01",
    timezone: str = "America/New_York",
    capacity: int = 1,
    slot_duration: int = 60,
    loading_minutes: int = 40,
    unloading_minutes: int = 35,
) -> tuple[Warehouse, SlotConfiguration]:
    warehouse = Warehouse(
        name="Test Distribution Center",
        code=code,
        address="100 Test Industrial Way",
        timezone=timezone,
        opening_time=time(6, 0),
        closing_time=time(22, 0),
        operating_days=[0, 1, 2, 3, 4, 5, 6],
    )
    db.add(warehouse)
    db.flush()
    config = SlotConfiguration(
        warehouse_id=warehouse.id,
        slot_duration_minutes=slot_duration,
        default_capacity=capacity,
        advance_booking_days=14,
        default_loading_minutes=loading_minutes,
        default_unloading_minutes=unloading_minutes,
    )
    db.add(config)
    db.commit()
    return warehouse, config


def create_user(db: Session, email: str, role: str, full_name: str = "Test User", warehouse_id: int | None = None) -> User:
    user = User(
        email=email,
        full_name=full_name,
        password_hash=hash_password(DEMO_PASSWORD),
        role=role,
    )
    db.add(user)
    db.flush()
    if role == "driver":
        db.add(DriverProfile(user_id=user.id))
    elif role == "staff":
        db.add(StaffProfile(user_id=user.id, warehouse_id=warehouse_id, employee_code=f"EMP-{user.id}"))
    db.commit()
    return user


def create_truck(db: Session, driver_id: int, registration: str, truck_type: str = "Box Truck", capacity_kg: int = 12000) -> Truck:
    truck = Truck(driver_id=driver_id, registration_number=registration, truck_type=truck_type, capacity_kg=capacity_kg)
    db.add(truck)
    db.commit()
    return truck


def create_dock(
    db: Session,
    warehouse_id: int,
    dock_number: str,
    *,
    max_capacity_kg: int = 25000,
    supported_truck_types: list[str] | None = None,
    supports_loading: bool = True,
    supports_unloading: bool = True,
    status: str = "available",
    dock_type: str = "Standard",
) -> Dock:
    dock = Dock(
        warehouse_id=warehouse_id,
        dock_number=dock_number,
        dock_type=dock_type,
        supported_truck_types=supported_truck_types if supported_truck_types is not None else [],
        max_capacity_kg=max_capacity_kg,
        supports_loading=supports_loading,
        supports_unloading=supports_unloading,
        status=status,
    )
    db.add(dock)
    db.commit()
    return dock


def create_future_slot(
    db: Session,
    warehouse: Warehouse,
    *,
    days_ahead: int = 1,
    start_time: time = time(10, 0),
    capacity: int = 1,
) -> TimeSlot:
    local_now = datetime.now(UTC).astimezone(ZoneInfo(warehouse.timezone))
    slot_date = (local_now + timedelta(days=days_ahead)).date()
    end_hour = (start_time.hour + 1) % 24
    slot = TimeSlot(
        warehouse_id=warehouse.id,
        slot_date=slot_date,
        start_time=start_time,
        end_time=time(end_hour, start_time.minute),
        capacity=capacity,
        booked_count=0,
        is_active=True,
    )
    db.add(slot)
    db.commit()
    return slot


def create_checkin_slot(
    db: Session,
    warehouse: Warehouse,
    *,
    capacity: int = 1,
) -> TimeSlot:
    """Create a slot whose check-in window always includes the current instant."""
    local_now = datetime.now(UTC).astimezone(ZoneInfo(warehouse.timezone))
    # Place "now" comfortably inside the check-in window (start-2h .. end+4h).
    # Do not clamp to warehouse opening hours: QR window logic is slot-based.
    start_dt = local_now.replace(minute=0, second=0, microsecond=0)
    end_dt = start_dt + timedelta(hours=1)
    window_start = start_dt - timedelta(hours=2)
    window_end = end_dt + timedelta(hours=4)
    if not (window_start <= local_now <= window_end):
        start_dt = (local_now - timedelta(minutes=30)).replace(minute=0, second=0, microsecond=0)
    return create_future_slot(
        db,
        warehouse,
        days_ahead=0,
        start_time=time(start_dt.hour, 0),
        capacity=capacity,
    )


def create_booking_record(
    db: Session,
    *,
    driver: User,
    truck: Truck,
    warehouse: Warehouse,
    slot: TimeSlot,
    operation_type: str = "unloading",
    status: str = "confirmed",
    checked_in: bool = False,
) -> Booking:
    token = generate_qr_token()
    booking = Booking(
        reference=f"SW-{slot.slot_date.strftime('%Y%m%d')}-{truck.id:04d}",
        driver_id=driver.id,
        truck_id=truck.id,
        warehouse_id=warehouse.id,
        time_slot_id=slot.id,
        operation_type=operation_type,
        goods_description="Palletised goods",
        status=status,
        qr_token=token,
        qr_token_hash=hash_qr_token(token),
        checked_in_at=datetime.now(UTC) if checked_in else None,
    )
    db.add(booking)
    slot.booked_count += 1
    db.commit()
    return booking
