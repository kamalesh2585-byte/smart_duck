import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from datetime import time as dtime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from starlette.websockets import WebSocketDisconnect

from app.core.database import SessionLocal
from app.main import app
from app.models import (
    Booking,
    DockAssignment,
    Operation,
    QRVerificationRecord,
    QueueEntry,
    TimeSlot,
)
from tests.conftest import (
    create_booking_record,
    create_checkin_slot,
    create_dock,
    create_future_slot,
    create_mini_warehouse,
    create_truck,
    create_user,
    login,
)


def test_health_and_auth_flow(client: TestClient, db):
    assert client.get("/health").json()["status"] == "ok"
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "newdriver@example.com",
            "full_name": "New Driver",
            "password": "StrongPass123!",
            "license_number": "DL-12345",
        },
    )
    assert reg.status_code == 201, reg.text
    tokens = reg.json()
    assert tokens["user"]["role"] == "driver"
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"})
    assert me.status_code == 200 and me.json()["email"] == "newdriver@example.com"

    refreshed = client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert refreshed.status_code == 200 and refreshed.json()["access_token"]

    bad = client.post("/api/auth/login", json={"email": "newdriver@example.com", "password": "wrong"})
    assert bad.status_code == 401 and bad.json()["error"]["code"] == "invalid_credentials"
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_scenario_8_role_based_access(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    create_user(db, "driver@test.com", "driver")
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    driver_headers = login(client, "driver@test.com")
    staff_headers = login(client, "staff@test.com")

    assert client.get("/api/users", headers=driver_headers).status_code == 403
    assert client.post("/api/docks", headers=driver_headers, json={
        "warehouse_id": warehouse.id, "dock_number": "D-99", "max_capacity_kg": 20000
    }).status_code == 403
    assert client.post("/api/qr/verify", headers=driver_headers, json={"token": "anything"}).status_code == 403
    assert client.post("/api/operations/1/check-in", headers=driver_headers).status_code == 403
    assert client.get("/api/analytics/report", headers=staff_headers).status_code == 403
    assert client.get("/api/docks", headers=driver_headers).status_code == 200


def test_booking_and_capacity_validation(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db, capacity=2)
    driver = create_user(db, "d1@test.com", "driver")
    truck = create_truck(db, driver.id, "T-100")
    slot = create_future_slot(db, warehouse, capacity=2)
    headers = login(client, "d1@test.com")
    other_truck = create_truck(db, driver.id, "T-101")

    payload = {
        "warehouse_id": warehouse.id,
        "truck_id": truck.id,
        "time_slot_id": slot.id,
        "operation_type": "unloading",
        "goods_description": "Pallets of paper",
    }
    created = client.post("/api/bookings", headers=headers, json=payload)
    assert created.status_code == 201, created.text
    data = created.json()
    assert data["status"] == "confirmed" and data["has_qr"] is True
    qr = client.get(f"/api/bookings/{data['id']}/qr", headers=headers)
    assert qr.status_code == 200 and qr.json()["image_data_url"].startswith("data:image/png;base64,")
    assert "SWQ-" in qr.json()["token"]

    # Conflicting active booking for same truck rejected.
    conflict = client.post("/api/bookings", headers=headers, json={**payload, "goods_description": "Duplicate"})
    assert conflict.status_code == 409 and conflict.json()["error"]["code"] == "truck_already_booked"

    # Fill remaining capacity with another truck, then reject the third.
    second = client.post("/api/bookings", headers=headers, json={**payload, "truck_id": other_truck.id})
    assert second.status_code == 201
    third_truck = create_truck(db, driver.id, "T-102")
    full = client.post("/api/bookings", headers=headers, json={**payload, "truck_id": third_truck.id})
    assert full.status_code == 409 and full.json()["error"]["code"] == "slot_full"

    availability = client.get(f"/api/slots/availability?warehouse_id={warehouse.id}", headers=headers).json()
    day = next(d for d in availability if d["date"] == slot.slot_date.isoformat())
    matched = next(s for s in day["slots"] if s["id"] == slot.id)
    assert matched["available_count"] == 0


def test_scenario_1_simultaneous_booking_final_slot(db):
    """Two drivers race for the last slot: exactly one succeeds."""
    warehouse, _ = create_mini_warehouse(db, capacity=1)
    slot = create_future_slot(db, warehouse, capacity=1)
    drivers = []
    for i in range(2):
        user = create_user(db, f"racer{i}@test.com", "driver", f"Racer {i}")
        create_truck(db, user.id, f"RACE-{i}")
        drivers.append(user)

    barrier = threading.Barrier(2)

    def attempt(idx: int) -> int:
        with TestClient(app) as c:
            headers = login(c, f"racer{idx}@test.com")
            payload = {
                "warehouse_id": warehouse.id,
                "truck_id": create_truck_from_db(idx),
                "time_slot_id": slot.id,
                "operation_type": "loading",
                "goods_description": "Race consignment",
            }
            barrier.wait(timeout=15)
            response = c.post("/api/bookings", headers=headers, json=payload)
            return response.status_code

    def create_truck_from_db(idx: int) -> int:
        with SessionLocal() as session:
            truck = session.scalar(select(TruckModel).where(TruckModel.registration_number == f"RACE-{idx}"))
            return truck.id

    from app.models import Truck as TruckModel

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = sorted(pool.map(attempt, [0, 1]))
    assert statuses == [201, 409], f"Expected exactly one success, got {statuses}"

    with SessionLocal() as session:
        fresh_slot = session.get(TimeSlot, slot.id)
        assert fresh_slot.booked_count == 1
        assert session.scalar(select(func_count()).where(Booking.time_slot_id == slot.id)) == 1


def func_count():
    from sqlalchemy import func

    return func.count(Booking.id)


def test_scenario_7_booking_cancellation_releases_capacity(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db, capacity=1)
    driver = create_user(db, "cancel@test.com", "driver")
    truck = create_truck(db, driver.id, "C-100")
    slot = create_future_slot(db, warehouse, capacity=1)
    headers = login(client, "cancel@test.com")

    booking = client.post("/api/bookings", headers=headers, json={
        "warehouse_id": warehouse.id,
        "truck_id": truck.id,
        "time_slot_id": slot.id,
        "operation_type": "unloading",
        "goods_description": "Cancel test cargo",
    }).json()
    assert client.get(f"/api/bookings/{booking['id']}/qr", headers=headers).status_code == 200

    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers, json={"reason": "Carrier delay"})
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    assert client.get(f"/api/bookings/{booking['id']}/qr", headers=headers).status_code == 409

    with SessionLocal() as session:
        assert session.get(TimeSlot, slot.id).booked_count == 0
        assert session.get(Booking, booking["id"]).qr_token is None

    # Slot capacity is released and can be booked again.
    new_truck = create_truck(db, driver.id, "C-101")
    rebooked = client.post("/api/bookings", headers=headers, json={
        "warehouse_id": warehouse.id,
        "truck_id": new_truck.id,
        "time_slot_id": slot.id,
        "operation_type": "unloading",
        "goods_description": "Replacement cargo",
    })
    assert rebooked.status_code == 201

    notifications = client.get("/api/notifications", headers=headers).json()
    assert any(n["type"] == "booking_cancelled" for n in notifications)


def test_scenarios_2_3_qr_verification_and_duplicate_checkin(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    driver = create_user(db, "driver@test.com", "driver")
    truck = create_truck(db, driver.id, "Q-100")
    dock = create_dock(db, warehouse.id, "D-01")
    slot = create_checkin_slot(db, warehouse, capacity=1)
    booking = create_booking_record(db, driver=driver, truck=truck, warehouse=warehouse, slot=slot)
    staff_headers = login(client, "staff@test.com")
    driver_headers = login(client, "driver@test.com")

    # Scenario 2: invalid QR token.
    invalid = client.post("/api/qr/verify", headers=staff_headers, json={"token": "SWQ-NOT-A-VALID-TOKEN"})
    assert invalid.status_code == 200 and invalid.json()["result"] == "invalid"

    # Valid QR verification for a slot within the check-in window.
    qr = client.get(f"/api/bookings/{booking.id}/qr", headers=driver_headers).json()
    valid = client.post("/api/qr/verify", headers=staff_headers, json={"token": qr["token"]})
    assert valid.status_code == 200 and valid.json()["result"] == "valid", valid.text
    assert valid.json()["truck_registration"] == "Q-100"
    assert valid.json()["driver_name"] is not None
    assert "password" not in valid.text.lower()

    # Check in once; then duplicate scan and duplicate check-in are rejected.
    check_in = client.post(f"/api/operations/{booking.id}/check-in", headers=staff_headers)
    assert check_in.status_code == 200, check_in.text
    duplicate = client.post("/api/qr/verify", headers=staff_headers, json={"token": qr["token"]})
    assert duplicate.json()["result"] == "duplicate"
    duplicate_checkin = client.post(f"/api/operations/{booking.id}/check-in", headers=staff_headers)
    assert duplicate_checkin.status_code == 409 and duplicate_checkin.json()["error"]["code"] == "duplicate_check_in"

    with SessionLocal() as session:
        records = session.scalars(select(QRVerificationRecord).where(QRVerificationRecord.booking_id == booking.id)).all()
        assert {r.result for r in records} == {"valid", "duplicate"}
        assigned = session.scalar(select(DockAssignment).where(DockAssignment.booking_id == booking.id))
        assert assigned.dock_id == dock.id


def test_scenario_4_no_compatible_dock_keeps_truck_in_queue(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    driver = create_user(db, "driver@test.com", "driver")
    # Heavy truck (40t), only a small 15t dock exists.
    truck = create_truck(db, driver.id, "H-400", truck_type="Container", capacity_kg=40000)
    create_dock(db, warehouse.id, "D-01", max_capacity_kg=15000, supported_truck_types=["Box Truck"])
    slot = create_checkin_slot(db, warehouse)
    booking = create_booking_record(db, driver=driver, truck=truck, warehouse=warehouse, slot=slot)
    headers = login(client, "staff@test.com")

    check_in = client.post(f"/api/operations/{booking.id}/check-in", headers=headers)
    assert check_in.status_code == 200
    queue = client.get("/api/queue", headers=headers).json()
    assert len(queue) == 1 and queue[0]["booking_id"] == booking.id
    assert queue[0]["dock_number"] is None
    assert queue[0]["estimated_wait_minutes"] is None

    with SessionLocal() as session:
        assert session.scalar(select(DockAssignment).where(DockAssignment.booking_id == booking.id)) is None
        assert session.get(Booking, booking.id).status == "checked_in"


def test_scenario_5_dock_completion_assigns_next_eligible_truck(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    d1 = create_user(db, "d1@test.com", "driver")
    d2 = create_user(db, "d2@test.com", "driver")
    t1 = create_truck(db, d1.id, "F-101", capacity_kg=12000)
    t2 = create_truck(db, d2.id, "F-102", capacity_kg=12000)
    create_dock(db, warehouse.id, "D-01", max_capacity_kg=20000)
    slot = create_checkin_slot(db, warehouse, capacity=3)
    b1 = create_booking_record(db, driver=d1, truck=t1, warehouse=warehouse, slot=slot)
    b2 = create_booking_record(db, driver=d2, truck=t2, warehouse=warehouse, slot=slot)
    headers = login(client, "staff@test.com")

    assert client.post(f"/api/operations/{b1.id}/check-in", headers=headers).status_code == 200
    assert client.post(f"/api/operations/{b2.id}/check-in", headers=headers).status_code == 200
    # b1 got the only dock, b2 stays in queue.
    assert client.get(f"/api/bookings/{b1.id}", headers=headers).json()["dock_number"] == "D-01"
    assert client.get(f"/api/bookings/{b2.id}", headers=headers).json()["dock_number"] is None
    assert client.get("/api/queue", headers=headers).json()[1]["position"] == 2

    assert client.post(f"/api/operations/{b1.id}/start", headers=headers).status_code == 200
    completed = client.post(f"/api/operations/{b1.id}/complete", headers=headers, json={"duration_minutes": 35})
    assert completed.status_code == 200, completed.text
    assert completed.json()["duration_minutes"] == 35

    with SessionLocal() as session:
        assert session.get(Booking, b1.id).status == "completed"
        assert session.get(Booking, b2.id).status == "dock_assigned"
        from app.models import Dock

        assert session.get(Dock, b2_dock_id(session, b2.id)).status == "reserved"
        assert session.scalar(select(QueueEntry).where(QueueEntry.booking_id == b1.id)) is None
        assert session.scalar(select(Operation).where(Operation.booking_id == b1.id)).status == "completed"


def b2_dock_id(session, booking_id: int) -> int:
    return session.scalar(select(DockAssignment.dock_id).where(DockAssignment.booking_id == booking_id))


def test_scenario_6_websocket_queue_updates(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    driver = create_user(db, "driver@test.com", "driver")
    truck = create_truck(db, driver.id, "WS-100")
    create_dock(db, warehouse.id, "D-01")
    slot = create_checkin_slot(db, warehouse)
    booking = create_booking_record(db, driver=driver, truck=truck, warehouse=warehouse, slot=slot)
    headers = login(client, "staff@test.com")
    token = headers["Authorization"].split(" ")[1]

    with client.websocket_connect(f"/ws?token={token}") as ws:
        response = client.post(f"/api/operations/{booking.id}/check-in", headers=headers)
        assert response.status_code == 200
        events = []
        for _ in range(5):
            events.append(ws.receive_json())
        names = {e["event"] for e in events}
        assert "queue:updated" in names
        assert "notification" in names

    # Invalid WS token is rejected with authentication close code 4401.
    with pytest.raises(WebSocketDisconnect) as exc:
        with client.websocket_connect("/ws?token=invalid"):
            pass
    assert exc.value.code == 4401


def test_wait_time_and_queue_position(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db, loading_minutes=30, unloading_minutes=30)
    create_user(db, "staff@test.com", "staff", warehouse_id=warehouse.id)
    create_dock(db, warehouse.id, "D-01")
    create_dock(db, warehouse.id, "D-02")
    slot = create_checkin_slot(db, warehouse, capacity=5)
    now = datetime.now(UTC)
    entries = []
    for i in range(3):
        driver = create_user(db, f"q{i}@test.com", "driver", f"Queue {i}")
        truck = create_truck(db, driver.id, f"Q-{i}", capacity_kg=10000)
        booking = create_booking_record(db, driver=driver, truck=truck, warehouse=warehouse, slot=slot)
        booking.checked_in_at = now - timedelta(minutes=10 - i * 2)
        db.add(QueueEntry(
            booking_id=booking.id,
            warehouse_id=warehouse.id,
            status="checked_in",
            priority=0,
            joined_at=booking.checked_in_at,
        ))
        entries.append(booking)
    db.commit()

    headers = login(client, "staff@test.com")
    queue = client.get("/api/queue", headers=headers).json()
    assert [item["position"] for item in queue] == [1, 2, 3]
    assert queue[0]["estimated_wait_minutes"] == 0
    assert queue[1]["estimated_wait_minutes"] == 0
    assert queue[2]["estimated_wait_minutes"] == 30

    driver_headers = login(client, "q2@test.com")
    position = client.get("/api/queue/me", headers=driver_headers).json()
    assert position["position"] == 3 and position["trucks_ahead"] == 2
    assert position["estimated_wait_minutes"] == 30


def test_analytics_overview_and_csv(client: TestClient, db):
    from app.seed import seed

    seed(db)
    admin_headers = login(client, "admin@warehouse.demo")
    overview = client.get("/api/analytics/overview", headers=admin_headers)
    assert overview.status_code == 200
    data = overview.json()
    assert data["total_bookings_today"] > 0
    assert data["active_loading"] >= 1 and data["active_unloading"] >= 1
    assert data["available_docks"] >= 0 and data["occupied_docks"] >= 2
    assert data["maintenance_docks"] == 1

    report = client.get("/api/analytics/report", headers=admin_headers)
    assert report.status_code == 200 and report.json()["completed_operations"] >= 4
    pdf_response = client.get("/api/analytics/report.pdf", headers=admin_headers)
    assert pdf_response.status_code == 200 and "application/pdf" in pdf_response.headers["content-type"]
    assert pdf_response.content.startswith(b"%PDF-")


def test_scenario_10_timezone_consistency(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db, timezone="America/New_York")
    driver = create_user(db, "tz@test.com", "driver")
    truck = create_truck(db, driver.id, "TZ-100")
    slot = create_future_slot(db, warehouse, start_time=dtime(23, 0), days_ahead=1)
    headers = login(client, "tz@test.com")

    booking = client.post("/api/bookings", headers=headers, json={
        "warehouse_id": warehouse.id,
        "truck_id": truck.id,
        "time_slot_id": slot.id,
        "operation_type": "loading",
        "goods_description": "Timezone check freight",
    })
    assert booking.status_code == 201, booking.text
    assert booking.json()["slot_start_time"] == "23:00:00"
    # 23:00 America/New_York in December is 04:00 UTC the following day.
    with SessionLocal() as session:
        b = session.get(Booking, booking.json()["id"])
        assert b.time_slot.slot_date == slot.slot_date
        assert b.time_slot.start_time == dtime(23, 0)

    # Slot availability honours warehouse local date, not UTC date.
    availability = client.get(f"/api/slots/availability?warehouse_id={warehouse.id}&days=3", headers=headers).json()
    local_today = datetime.now(UTC).astimezone(ZoneInfo("America/New_York")).date()
    assert availability[0]["date"] == local_today.isoformat()


def test_database_constraints_and_audit(client: TestClient, db):
    warehouse, _ = create_mini_warehouse(db)
    driver = create_user(db, "db@test.com", "driver")
    dock = create_dock(db, warehouse.id, "D-01")
    slot = create_future_slot(db, warehouse)
    booking = create_booking_record(db, driver=driver, truck=create_truck(db, driver.id, "DB-1"), warehouse=warehouse, slot=slot)
    create_user(db, "admin@test.com", "admin")
    headers = login(client, "admin@test.com")

    with pytest.raises(IntegrityError):
        with SessionLocal() as session:
            session.add(DockAssignment(
                booking_id=booking.id,
                dock_id=dock.id,
                warehouse_id=warehouse.id,
                status="active",
                assigned_at=datetime.now(UTC),
            ))
            session.add(DockAssignment(
                booking_id=booking.id,
                dock_id=dock.id,
                warehouse_id=warehouse.id,
                status="active",
                assigned_at=datetime.now(UTC),
            ))
            session.commit()

    logs = client.get("/api/users/audit-logs", headers=headers).json()
    assert any(log["action"] == "auth.login" for log in logs)


def test_availability_generated_slots_are_committed_and_bookable(client: TestClient, db):
    """GET /slots/availability lazily creates slots; they must be durable for later booking requests."""
    warehouse, _ = create_mini_warehouse(db)
    driver = create_user(db, "avail@test.com", "driver")
    truck = create_truck(db, driver.id, "AV-1")
    headers = login(client, "avail@test.com")

    availability = client.get(f"/api/slots/availability?warehouse_id={warehouse.id}&days=3", headers=headers)
    assert availability.status_code == 200, availability.text
    slots = [slot for day in availability.json() for slot in day["slots"]]
    assert slots
    chosen = slots[0]

    with SessionLocal() as session:
        assert session.get(TimeSlot, chosen["id"]) is not None

    booking = client.post("/api/bookings", headers=headers, json={
        "warehouse_id": warehouse.id,
        "truck_id": truck.id,
        "time_slot_id": chosen["id"],
        "operation_type": "unloading",
        "goods_description": "Availability-generated slot booking",
    })
    assert booking.status_code == 201, booking.text
