from __future__ import annotations

from datetime import date, datetime, time
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Index, Integer, String, Time, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import DockStatus
from app.models.base import TimestampMixin

if TYPE_CHECKING:
    from app.models import Booking, DockAssignment


class Warehouse(TimestampMixin):
    __tablename__ = "warehouses"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", nullable=False)
    opening_time: Mapped[time] = mapped_column(Time, default=time(6, 0), nullable=False)
    closing_time: Mapped[time] = mapped_column(Time, default=time(22, 0), nullable=False)
    operating_days: Mapped[list[int]] = mapped_column(JSONB, default=lambda: [0, 1, 2, 3, 4, 5, 6], nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    docks: Mapped[list[Dock]] = relationship(back_populates="warehouse", cascade="all, delete-orphan")
    slot_configuration: Mapped[SlotConfiguration | None] = relationship(
        back_populates="warehouse", uselist=False, cascade="all, delete-orphan"
    )


class SlotConfiguration(TimestampMixin):
    __tablename__ = "slot_configurations"

    id: Mapped[int] = mapped_column(primary_key=True)
    warehouse_id: Mapped[int] = mapped_column(
        ForeignKey("warehouses.id", ondelete="CASCADE"), unique=True, index=True
    )
    slot_duration_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    default_capacity: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    advance_booking_days: Mapped[int] = mapped_column(Integer, default=14, nullable=False)
    default_loading_minutes: Mapped[int] = mapped_column(Integer, default=45, nullable=False)
    default_unloading_minutes: Mapped[int] = mapped_column(Integer, default=40, nullable=False)
    priority_rules: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    warehouse: Mapped[Warehouse] = relationship(back_populates="slot_configuration")


class TimeSlot(TimestampMixin):
    __tablename__ = "time_slots"
    __table_args__ = (
        UniqueConstraint("warehouse_id", "slot_date", "start_time", name="uq_slot_warehouse_date_start"),
        Index("ix_time_slots_lookup", "warehouse_id", "slot_date", "is_active"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id", ondelete="CASCADE"), index=True)
    slot_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    booked_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    warehouse: Mapped[Warehouse] = relationship()
    bookings: Mapped[list[Booking]] = relationship(back_populates="time_slot")


class Dock(TimestampMixin):
    __tablename__ = "docks"
    __table_args__ = (UniqueConstraint("warehouse_id", "dock_number", name="uq_dock_warehouse_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id", ondelete="CASCADE"), index=True)
    dock_number: Mapped[str] = mapped_column(String(20), nullable=False)
    dock_type: Mapped[str] = mapped_column(String(60), default="Standard", nullable=False)
    supported_truck_types: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    max_capacity_kg: Mapped[int] = mapped_column(Integer, nullable=False)
    supports_loading: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    supports_unloading: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default=DockStatus.AVAILABLE.value, nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    warehouse: Mapped[Warehouse] = relationship(back_populates="docks")
    assignments: Mapped[list[DockAssignment]] = relationship(back_populates="dock")
    maintenances: Mapped[list[DockMaintenance]] = relationship(
        back_populates="dock", cascade="all, delete-orphan"
    )


class DockMaintenance(TimestampMixin):
    __tablename__ = "dock_maintenances"

    id: Mapped[int] = mapped_column(primary_key=True)
    dock_id: Mapped[int] = mapped_column(ForeignKey("docks.id", ondelete="CASCADE"), index=True)
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    dock: Mapped[Dock] = relationship(back_populates="maintenances")
