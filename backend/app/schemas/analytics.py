from datetime import date

from pydantic import BaseModel


class OverviewMetrics(BaseModel):
    date: date
    total_bookings_today: int
    confirmed_bookings: int
    waiting_trucks: int
    active_loading: int
    active_unloading: int
    completed_operations: int
    available_docks: int
    occupied_docks: int
    maintenance_docks: int
    delayed_trucks: int


class DailyTrendPoint(BaseModel):
    date: date
    bookings: int
    completed: int
    cancelled: int
    no_show: int


class DockUtilizationPoint(BaseModel):
    dock_number: str
    completed_operations: int
    busy_minutes: int
    utilization_percent: float


class AnalyticsReport(BaseModel):
    start_date: date
    end_date: date
    total_arrivals: int
    completed_operations: int
    cancelled_bookings: int
    no_show_bookings: int
    average_wait_minutes: float
    average_loading_minutes: float
    average_unloading_minutes: float
    daily_trends: list[DailyTrendPoint]
    dock_utilization: list[DockUtilizationPoint]
