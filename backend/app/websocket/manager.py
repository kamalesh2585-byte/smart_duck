import logging
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: dict[str, tuple[WebSocket, int, str]] = {}

    async def connect(self, websocket: WebSocket, connection_id: str, user_id: int, role: str) -> None:
        await websocket.accept()
        self._connections[connection_id] = (websocket, user_id, role)
        logger.info("WebSocket connected: user=%s role=%s total=%s", user_id, role, len(self._connections))

    def disconnect(self, connection_id: str) -> None:
        self._connections.pop(connection_id, None)

    async def send_to_user(self, user_id: int, event: str, data: dict[str, Any]) -> None:
        for conn_id, (websocket, uid, _role) in list(self._connections.items()):
            if uid != user_id:
                continue
            try:
                await websocket.send_json({"event": event, "data": data})
            except Exception:
                logger.debug("Failed sending to user %s on connection %s", user_id, conn_id)
                self.disconnect(conn_id)

    async def broadcast(self, event: str, data: dict[str, Any], roles: set[str] | None = None) -> None:
        for conn_id, (websocket, _uid, role) in list(self._connections.items()):
            if roles and role not in roles:
                continue
            try:
                await websocket.send_json({"event": event, "data": data})
            except Exception:
                logger.debug("Failed broadcasting to connection %s", conn_id)
                self.disconnect(conn_id)

    @property
    def connection_count(self) -> int:
        return len(self._connections)


manager = ConnectionManager()
