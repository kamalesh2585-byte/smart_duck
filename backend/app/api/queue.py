from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.db_utils import commit
from app.core.deps import get_current_user, require_roles
from app.core.enums import UserRole
from app.models import User
from app.schemas.queue import PriorityUpdateRequest, QueueEntryOut, QueuePositionOut
from app.services.booking import load_booking
from app.services.queue import get_driver_queue_position, get_queue, update_priority
from app.websocket.events import queue_event

router = APIRouter(prefix="/api/queue", tags=["queue"])


@router.get("", response_model=list[QueueEntryOut])
def get_live_queue(
    warehouse_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QueueEntryOut]:
    if current_user.role == UserRole.STAFF.value and current_user.staff_profile:
        warehouse_id = current_user.staff_profile.warehouse_id
    return get_queue(db, warehouse_id)


@router.get("/me", response_model=QueuePositionOut)
def get_my_position(
    current_user: User = Depends(require_roles(UserRole.DRIVER)),
    db: Session = Depends(get_db),
) -> QueuePositionOut:
    return get_driver_queue_position(db, current_user.id)


@router.patch("/{booking_id}/priority", response_model=QueueEntryOut)
def patch_priority(
    booking_id: int,
    payload: PriorityUpdateRequest,
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.STAFF)),
    db: Session = Depends(get_db),
) -> QueueEntryOut:
    booking = load_booking(db, booking_id)
    update_priority(db, booking, payload.priority, actor)
    commit(db)
    queue_event(db, "queue:updated", {"warehouse_id": booking.warehouse_id})
    match = next((e for e in get_queue(db, booking.warehouse_id) if e.booking_id == booking_id), None)
    from app.core.errors import APIError

    if match is None:
        raise APIError(404, "queue_entry_not_found", "Booking is not in the active queue")
    return match
