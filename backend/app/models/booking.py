from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import BookingStatus
from app.models.base import TimestampMixin

if TYPE_CHECKING:
    from app.models import Dock, Operation, QRVerificationRecord, TimeSlot, User, Warehouse


class Truck(TimestampMixin):
    __tablename__ = "trucks"
    __table_args__ = (UniqueConstraint("registration_number", name="uq_truck_registration"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    driver_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    registration_number: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    truck_type: Mapped[str] = mapped_column(String(60), nullable=False)
    capacity_kg: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)

    driver: Mapped[User] = relationship()
    bookings: Mapped[list[Booking]] = relationship(back_populates="truck")


class Booking(TimestampMixin):
    __tablename__ = "bookings"
    __table_args__ = (
        UniqueConstraint("reference", name="uq_booking_reference"),
        UniqueConstraint("qr_token_hash", name="uq_booking_qr_token_hash"),
        Index("ix_bookings_warehouse_status_date", "warehouse_id", "status", "created_at"),
        Index("ix_bookings_driver_created", "driver_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(40), nullable=False)
    driver_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    truck_id: Mapped[int] = mapped_column(ForeignKey("trucks.id", ondelete="RESTRICT"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id", ondelete="RESTRICT"), index=True)
    time_slot_id: Mapped[int] = mapped_column(ForeignKey("time_slots.id", ondelete="RESTRICT"), index=True)
    operation_type: Mapped[str] = mapped_column(String(20), nullable=False)
    goods_description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=BookingStatus.PENDING.value, nullable=False, index=True)
    priority: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    qr_token: Mapped[str | None] = mapped_column(String(128), nullable=True)
    qr_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancellation_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    driver: Mapped[User] = relationship(foreign_keys=[driver_id])
    truck: Mapped[Truck] = relationship(back_populates="bookings")
    warehouse: Mapped[Warehouse] = relationship()
    time_slot: Mapped[TimeSlot] = relationship(back_populates="bookings")
    queue_entry: Mapped[QueueEntry | None] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    dock_assignments: Mapped[list[DockAssignment]] = relationship(back_populates="booking")
    qr_verifications: Mapped[list[QRVerificationRecord]] = relationship(back_populates="booking")
    operation: Mapped[Operation | None] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )


class QueueEntry(TimestampMixin):
    __tablename__ = "queue_entries"
    __table_args__ = (
        UniqueConstraint("booking_id", name="uq_queue_booking"),
        Index("ix_queue_active_order", "warehouse_id", "status", "priority", "joined_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    priority: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    left_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    estimated_wait_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)

    booking: Mapped[Booking] = relationship(back_populates="queue_entry")
    warehouse: Mapped[Warehouse] = relationship()


class DockAssignment(TimestampMixin):
    __tablename__ = "dock_assignments"
    __table_args__ = (
        Index(
            "uq_assignment_active_booking",
            "booking_id",
            unique=True,
            postgresql_where="status = 'active'",
        ),
        Index(
            "uq_assignment_active_dock",
            "dock_id",
            unique=True,
            postgresql_where="status = 'active'",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), index=True)
    dock_id: Mapped[int] = mapped_column(ForeignKey("docks.id", ondelete="RESTRICT"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id", ondelete="RESTRICT"), index=True)
    assigned_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    is_override: Mapped[bool] = mapped_column(default=False, nullable=False)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    booking: Mapped[Booking] = relationship(back_populates="dock_assignments")
    dock: Mapped[Dock] = relationship(back_populates="assignments")
    assigned_by: Mapped[User | None] = relationship()
