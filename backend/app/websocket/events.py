from typing import Any

from fastapi import WebSocketDisconnect
from sqlalchemy.orm import Session

from app.websocket.manager import manager


def queue_event(
    db: Session,
    event: str,
    data: dict[str, Any],
    *,
    user_id: int | None = None,
    roles: set[str] | None = None,
) -> None:
    """Stage a realtime event to be emitted after the DB transaction commits."""
    events: list[dict[str, Any]] = db.info.setdefault("realtime_events", [])
    events.append({"event": event, "data": data, "user_id": user_id, "roles": roles})


async def flush_events(db: Session) -> None:
    if not db.info.get("committed"):
        return
    events = db.info.pop("realtime_events", [])
    for item in events:
        try:
            if item["user_id"] is not None:
                await manager.send_to_user(item["user_id"], item["event"], item["data"])
            else:
                await manager.broadcast(item["event"], item["data"], item["roles"])
        except WebSocketDisconnect:
            manager.disconnect("")
