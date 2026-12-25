"""Idempotent demonstration data seeder. Development use only."""

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db_utils import commit
from app.core.enums import (
    BookingStatus,
    DockStatus,
    OperationStatus,
    OperationType,
    QueueStatus,
    UserRole,
)
from app.core.security import generate_qr_token, hash_password, hash_qr_token
from app.models import (
    Booking,
    Dock,
    DockAssignment,
    DriverProfile,
    Operation,
    QueueEntry,
    SlotConfiguration,
    StaffProfile,
    TimeSlot,
    Truck,
    User,
    Warehouse,
)
from app.services.slots import ensure_slots_for_range

DEMO_PASSWORD = "DemoPass123!"

DRIVERS = [
    ("driver1@warehouse.demo", "Marcus Reed", "555-0101", "DL-448201"),
    ("driver2@warehouse.demo", "Elena Ortiz", "555-0102", "DL-559314"),
    ("driver3@warehouse.demo", "Devon Brooks", "555-0103", "DL-662118"),
    ("driver4@warehouse.demo", "Priya Nair", "555-0104", "DL-773902"),
    ("driver5@warehouse.demo", "Tomas Lind", "555-0105", "DL-884127"),
    ("driver6@warehouse.demo", "Aisha Bello", "555-0106", "DL-995433"),
]

STAFF = [
    ("staff1@warehouse.demo", "Nathan Cole", "555-0201", "STF-101"),
    ("staff2@warehouse.demo", "Rosa Delgado", "555-0202", "STF-102"),
    ("staff3@warehouse.demo", "Owen Park", "555-0203", "STF-103"),
]

ADMIN = ("admin@warehouse.demo", "Claire Bennett", "555-0301")

TRUCKS = [
    (0, "TRK-1042", "Box Truck", 14000),
    (0, "TRK-1088", "Reefer", 12000),
    (1, "TRK-2215", "Flatbed", 32000),
    (1, "TRK-2270", "Box Truck", 9000),
    (2, "TRK-3301", "Container", 38000),
    (2, "TRK-3367", "Box Truck", 16000),
    (3, "TRK-4410", "Reefer", 11000),
    (3, "TRK-4492", "Flatbed", 28000),
    (4, "TRK-5523", "Box Truck", 18000),
    (4, "TRK-5581", "Container", 40000),
    (5, "TRK-6634", "Box Truck", 10000),
    (5, "TRK-6690", "Reefer", 15000),
]

DOCKS = [
    ("D-01", "Standard", ["Box Truck", "Reefer", "Flatbed", "Container"], 25000, True, True, DockStatus.AVAILABLE),
    ("D-02", "Reefer", ["Box Truck", "Reefer"], 16000, True, True, DockStatus.AVAILABLE),
    ("D-03", "Heavy", ["Flatbed", "Container"], 45000, True, True, DockStatus.AVAILABLE),
    ("D-04", "Standard", ["Box Truck", "Reefer"], 14000, True, True, DockStatus.AVAILABLE),
]


def _ref(date_str: str, idx: int) -> str:
    return f"SW-{date_str.replace('-', '')}-{idx:04d}"


def seed(db: Session) -> dict:
    existing = db.scalar(select(Warehouse).where(Warehouse.code == "NGD-01"))
    if existing is not None:
        return {"seeded": False, "message": "Demo data already present"}

    warehouse = Warehouse(
        name="Northgate Distribution Center",
        code="NGD-01",
        address="1400 Northgate Industrial Pkwy, Columbus, OH 43228",
        timezone="America/New_York",
        opening_time=time(6, 0),
        closing_time=time(22, 0),
        operating_days=[0, 1, 2, 3, 4, 5, 6],
        is_active=True,
    )
    db.add(warehouse)
    db.flush()
    db.add(
        SlotConfiguration(
            warehouse_id=warehouse.id,
            slot_duration_minutes=60,
            default_capacity=3,
            advance_booking_days=14,
            default_loading_minutes=45,
            default_unloading_minutes=40,
        )
    )
    for (
        number,
        dock_type,
        truck_types,
        capacity,
        loading,
        unloading,
        status,
    ) in DOCKS:
        db.add(
            Dock(
                warehouse_id=warehouse.id,
                dock_number=number,
                dock_type=dock_type,
                supported_truck_types=truck_types,
                max_capacity_kg=capacity,
                supports_loading=loading,
                supports_unloading=unloading,
                status=status.value,
            )
        )
    db.flush()
    docks = {d.dock_number: d for d in db.scalars(select(Dock).where(Dock.warehouse_id == warehouse.id)).all()}

    drivers: list[User] = []
    for email, name, phone, license_no in DRIVERS:
        user = User(
            email=email,
            full_name=name,
            phone=phone,
            password_hash=hash_password(DEMO_PASSWORD),
            role=UserRole.DRIVER.value,
        )
        db.add(user)
        db.flush()
        db.add(DriverProfile(user_id=user.id, license_number=license_no))
        drivers.append(user)

    staff_users: list[User] = []
    for email, name, phone, code in STAFF:
        user = User(
            email=email,
            full_name=name,
            phone=phone,
            password_hash=hash_password(DEMO_PASSWORD),
            role=UserRole.STAFF.value,
        )
        db.add(user)
        db.flush()
        db.add(StaffProfile(user_id=user.id, warehouse_id=warehouse.id, employee_code=code))
        staff_users.append(user)

    admin = User(
        email=ADMIN[0],
        full_name=ADMIN[1],
        phone=ADMIN[2],
        password_hash=hash_password(DEMO_PASSWORD),
        role=UserRole.ADMIN.value,
    )
    db.add(admin)
    db.flush()

    trucks: list[Truck] = []
    for driver_idx, registration, truck_type, capacity in TRUCKS:
        truck = Truck(
            driver_id=drivers[driver_idx].id,
            registration_number=registration,
            truck_type=truck_type,
            capacity_kg=capacity,
        )
        db.add(truck)
        trucks.append(truck)
    db.flush()

    tz = ZoneInfo(warehouse.timezone)
    local_now = datetime.now(UTC).astimezone(tz)
    today = local_now.date()
    tomorrow = today + timedelta(days=1)
    ensure_slots_for_range(db, warehouse, today, tomorrow + timedelta(days=2))

    def slot_at(day: date, hour: int) -> TimeSlot:
        start = time(max(6, min(21, hour)), 0)
        slot = db.scalar(
            select(TimeSlot).where(
                TimeSlot.warehouse_id == warehouse.id,
                TimeSlot.slot_date == day,
                TimeSlot.start_time == start,
            )
        )
        assert slot is not None
        return slot

    base_hour = local_now.hour
    s_past = slot_at(today, base_hour - 3)
    s_active = slot_at(today, base_hour - 1)
    s_upcoming_today = slot_at(today, base_hour + 1)
    s_upcoming_tomorrow = [slot_at(tomorrow, h) for h in (8, 9, 10, 11)]

    def make_booking(
        slot: TimeSlot,
        truck: Truck,
        operation_type: str,
        goods: str,
        status: BookingStatus | str,
        idx: int,
        *,
        checked_in_at: datetime | None = None,
        priority: int = 0,
    ) -> Booking:
        token = generate_qr_token() if status not in (BookingStatus.CANCELLED, BookingStatus.NO_SHOW) else None
        booking = Booking(
            reference=_ref(slot.slot_date.isoformat(), idx),
            driver_id=truck.driver_id,
            truck_id=truck.id,
            warehouse_id=warehouse.id,
            time_slot_id=slot.id,
            operation_type=operation_type,
            goods_description=goods,
            status=status.value if isinstance(status, BookingStatus) else status,
            priority=priority,
            qr_token=token,
            qr_token_hash=hash_qr_token(token) if token else None,
            checked_in_at=checked_in_at,
        )
        db.add(booking)
        db.flush()
        slot.booked_count += 1
        return booking

    def assign_and_operate(booking: Booking, dock: Dock, op_status: OperationStatus, started_minutes_ago: int = 0):
        now = datetime.now(UTC)
        assignment = DockAssignment(
            booking_id=booking.id,
            dock_id=dock.id,
            warehouse_id=warehouse.id,
            assigned_by_id=staff_users[0].id,
            status="active" if op_status != OperationStatus.COMPLETED else "released",
            is_override=False,
            assigned_at=now - timedelta(minutes=started_minutes_ago + 10),
            released_at=now if op_status == OperationStatus.COMPLETED else None,
        )
        db.add(assignment)
        db.flush()
        dock.status = (
            DockStatus.OCCUPIED.value
            if op_status == OperationStatus.IN_PROGRESS.value
            else DockStatus.AVAILABLE.value
        )
        operation = Operation(
            booking_id=booking.id,
            dock_assignment_id=assignment.id,
            warehouse_id=warehouse.id,
            operation_type=booking.operation_type,
            status=op_status.value,
            started_at=now - timedelta(minutes=started_minutes_ago) if op_status != OperationStatus.NOT_STARTED else None,
            completed_at=now if op_status == OperationStatus.COMPLETED else None,
            started_by_id=staff_users[0].id if op_status != OperationStatus.NOT_STARTED else None,
            completed_by_id=staff_users[0].id if op_status == OperationStatus.COMPLETED else None,
            duration_minutes=42 if op_status == OperationStatus.COMPLETED else None,
        )
        db.add(operation)
        return assignment

    now = datetime.now(UTC)
    s0, s1, s2, s3 = s_past, s_active, s_active, s_upcoming_today

    # Completed operations (history + analytics data).
    for i, (truck_idx, dock_number, op_type, goods) in enumerate(
        [
            (0, "D-01", OperationType.UNLOADING.value, "Retail grocery pallets"),
            (2, "D-03", OperationType.LOADING.value, "Steel framing bundles"),
            (6, "D-02", OperationType.UNLOADING.value, "Temperature-controlled dairy"),
            (10, "D-04", OperationType.LOADING.value, "Packaged consumer goods"),
        ]
    ):
        booking = make_booking(s0, trucks[truck_idx], op_type, goods, BookingStatus.COMPLETED, 1 + i, checked_in_at=now - timedelta(hours=3 + i))
        booking.completed_at = now - timedelta(hours=2 + i)
        assign_and_operate(booking, docks[dock_number], OperationStatus.COMPLETED, 150)

    # Active in-progress operations.
    for i, (truck_idx, dock_number, op_type, goods) in enumerate(
        [
            (1, "D-02", OperationType.UNLOADING.value, "Chilled beverage cases"),
            (4, "D-03", OperationType.LOADING.value, "Industrial machinery crates"),
        ]
    ):
        booking = make_booking(s1, trucks[truck_idx], op_type, goods, BookingStatus.IN_PROGRESS, 10 + i, checked_in_at=now - timedelta(minutes=55 - i * 10))
        assign_and_operate(booking, docks[dock_number], OperationStatus.IN_PROGRESS, 18 + i * 5)
        db.add(
            QueueEntry(
                booking_id=booking.id,
                warehouse_id=warehouse.id,
                status=QueueStatus.UNLOADING.value if op_type == OperationType.UNLOADING.value else QueueStatus.LOADING.value,
                priority=0,
                joined_at=booking.checked_in_at,
            )
        )

    # Waiting / checked-in trucks (queue).
    waiting_specs = [
        (3, OperationType.LOADING.value, "Palletised home appliances", QueueStatus.WAITING.value, 40),
        (7, OperationType.LOADING.value, "Fabricated steel sheets", QueueStatus.WAITING.value, 28),
        (8, OperationType.UNLOADING.value, "Electronics cartons", QueueStatus.CHECKED_IN.value, 12),
        (11, OperationType.UNLOADING.value, "Frozen food shipments", QueueStatus.WAITING.value, 5),
    ]
    for i, (truck_idx, op_type, goods, q_status, minutes_ago) in enumerate(waiting_specs):
        checked_in = now - timedelta(minutes=minutes_ago)
        booking = make_booking(
            s2,
            trucks[truck_idx],
            op_type,
            goods,
            BookingStatus.WAITING.value if q_status == QueueStatus.WAITING.value else BookingStatus.CHECKED_IN.value,
            20 + i,
            checked_in_at=checked_in,
        )
        db.add(
            QueueEntry(
                booking_id=booking.id,
                warehouse_id=warehouse.id,
                status=q_status,
                priority=0,
                joined_at=checked_in,
            )
        )

    # Confirmed upcoming bookings (today + tomorrow).
    upcoming_specs = [
        (s3, 5, OperationType.UNLOADING.value, "Automotive components"),
        (s3, 9, OperationType.LOADING.value, "Bulk chemical drums"),
        (s_upcoming_tomorrow[0], 0, OperationType.LOADING.value, "Retail restock pallets"),
        (s_upcoming_tomorrow[1], 2, OperationType.UNLOADING.value, "Construction materials"),
        (s_upcoming_tomorrow[2], 6, OperationType.UNLOADING.value, "Dairy and produce"),
        (s_upcoming_tomorrow[3], 10, OperationType.LOADING.value, "Household goods"),
    ]
    for i, (slot, truck_idx, op_type, goods) in enumerate(upcoming_specs):
        make_booking(slot, trucks[truck_idx], op_type, goods, BookingStatus.CONFIRMED, 30 + i)

    # Cancelled and no-show records for reporting realism.
    cancelled = make_booking(s2, trucks[5], OperationType.LOADING.value, "Cancelled shipment", BookingStatus.CANCELLED, 90)
    cancelled.cancellation_reason = "Delivery rescheduled by carrier"
    cancelled_slot = db.get(TimeSlot, cancelled.time_slot_id)
    if cancelled_slot:
        cancelled_slot.booked_count = max(0, cancelled_slot.booked_count - 1)
    no_show = make_booking(s0, trucks[9], OperationType.UNLOADING.value, "Missed appointment", BookingStatus.NO_SHOW, 91)
    no_show_slot = db.get(TimeSlot, no_show.time_slot_id)
    if no_show_slot:
        no_show_slot.booked_count = max(0, no_show_slot.booked_count - 1)

    # Set maintenance on one dock to demonstrate dock status coverage.
    maintenance_dock = Dock(
        warehouse_id=warehouse.id,
        dock_number="D-05",
        dock_type="Standard",
        supported_truck_types=["Box Truck", "Reefer"],
        max_capacity_kg=18000,
        supports_loading=True,
        supports_unloading=True,
        status=DockStatus.MAINTENANCE.value,
        notes="Scheduled hydraulic door servicing",
    )
    db.add(maintenance_dock)

    commit(db)
    return {
        "seeded": True,
        "warehouse": warehouse.code,
        "drivers": len(drivers),
        "staff": len(staff_users),
        "trucks": len(trucks),
        "docks": len(DOCKS) + 1,
        "password": DEMO_PASSWORD,
    }


if __name__ == "__main__":
    from app.core.database import SessionLocal

    with SessionLocal() as session:
        print(seed(session))
