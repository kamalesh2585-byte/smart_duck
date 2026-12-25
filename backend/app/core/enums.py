from enum import StrEnum


class UserRole(StrEnum):
    DRIVER = "driver"
    STAFF = "staff"
    ADMIN = "admin"


class OperationType(StrEnum):
    LOADING = "loading"
    UNLOADING = "unloading"


class BookingStatus(StrEnum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    ARRIVED = "arrived"
    CHECKED_IN = "checked_in"
    WAITING = "waiting"
    DOCK_ASSIGNED = "dock_assigned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    NO_SHOW = "no_show"


class ActiveBookingStatuses:
    VALUES = {
        BookingStatus.PENDING,
        BookingStatus.CONFIRMED,
        BookingStatus.ARRIVED,
        BookingStatus.CHECKED_IN,
        BookingStatus.WAITING,
        BookingStatus.DOCK_ASSIGNED,
        BookingStatus.IN_PROGRESS,
    }
    TERMINAL = {BookingStatus.CANCELLED, BookingStatus.COMPLETED, BookingStatus.NO_SHOW}


class DockStatus(StrEnum):
    AVAILABLE = "available"
    RESERVED = "reserved"
    OCCUPIED = "occupied"
    MAINTENANCE = "maintenance"
    DISABLED = "disabled"


class QueueStatus(StrEnum):
    NOT_ARRIVED = "not_arrived"
    CHECKED_IN = "checked_in"
    WAITING = "waiting"
    DOCK_ASSIGNED = "dock_assigned"
    LOADING = "loading"
    UNLOADING = "unloading"
    COMPLETED = "completed"
    REMOVED = "removed"


class ActiveQueueStatuses:
    VALUES = {
        QueueStatus.CHECKED_IN,
        QueueStatus.WAITING,
        QueueStatus.DOCK_ASSIGNED,
        QueueStatus.LOADING,
        QueueStatus.UNLOADING,
    }


class AssignmentStatus(StrEnum):
    ACTIVE = "active"
    RELEASED = "released"


class OperationStatus(StrEnum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class QRVerificationResult(StrEnum):
    VALID = "valid"
    INVALID = "invalid"
    DUPLICATE = "duplicate"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    WRONG_TIME = "wrong_time"
