"""Per-exam WebSocket connection registry."""
import asyncio
import json
from typing import Dict, Set
from fastapi import WebSocket


class LiveBus:
    def __init__(self):
        self.rooms: Dict[str, Set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def join(self, exam_id: str, ws: WebSocket) -> None:
        async with self._lock:
            self.rooms.setdefault(exam_id, set()).add(ws)

    async def leave(self, exam_id: str, ws: WebSocket) -> None:
        async with self._lock:
            if exam_id in self.rooms:
                self.rooms[exam_id].discard(ws)
                if not self.rooms[exam_id]:
                    self.rooms.pop(exam_id, None)

    async def broadcast(self, exam_id: str, payload: dict) -> None:
        conns = list(self.rooms.get(exam_id, set()))
        if not conns:
            return
        msg = json.dumps(payload, default=str)
        dead = []
        for ws in conns:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.leave(exam_id, ws)


bus = LiveBus()
