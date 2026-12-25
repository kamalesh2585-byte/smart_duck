import logging
import uuid

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.models import User
from app.websocket.manager import manager

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    db: Session = Depends(get_db),
) -> None:
    try:
        payload = decode_token(token, "access")
    except ValueError:
        await websocket.close(code=4401, reason="Invalid token")
        return
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        await websocket.close(code=4403, reason="Inactive user")
        return

    connection_id = str(uuid.uuid4())
    await manager.connect(websocket, connection_id, user.id, user.role)
    try:
        while True:
            # Keep the socket open; ignore client heartbeat/text frames.
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(connection_id)
    except Exception:
        logger.exception("WebSocket error for connection %s", connection_id)
        manager.disconnect(connection_id)
