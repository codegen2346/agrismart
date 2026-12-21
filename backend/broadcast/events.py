"""In-process fan-out of alert change events to connected farmer clients (SSE).

Events carry only ids and a type. Clients refetch from the database, which is
the source of truth, so a missed event costs at most one polling interval.
This hub lives in one process. Running several API workers requires a shared
broker (e.g. PostgreSQL LISTEN/NOTIFY or Redis); clients still fall back to
polling, so delivery stays correct, only slower.
"""
from __future__ import annotations

import asyncio
import threading
from collections import defaultdict


class AlertHub:
    def __init__(self):
        self._loop: asyncio.AbstractEventLoop | None = None
        self._subs: dict[int, set[tuple[str, asyncio.Queue]]] = defaultdict(set)
        self._lock = threading.Lock()

    def bind(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def subscribe(self, user_id: int, session_hash: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        with self._lock:
            self._subs[user_id].add((session_hash, q))
        return q

    def unsubscribe(self, user_id: int, q: asyncio.Queue) -> None:
        with self._lock:
            self._subs[user_id] = {s for s in self._subs[user_id] if s[1] is not q}
            if not self._subs[user_id]:
                self._subs.pop(user_id, None)

    def connected(self, user_id: int) -> int:
        with self._lock:
            return len(self._subs.get(user_id, ()))

    def _put(self, q: asyncio.Queue, item) -> None:
        try:
            q.put_nowait(item)
        except asyncio.QueueFull:
            pass  # client is not reading; it resynchronises on reconnect

    def _dispatch(self, targets: list[asyncio.Queue], item) -> None:
        if self._loop is None or self._loop.is_closed():
            return
        for q in targets:
            self._loop.call_soon_threadsafe(self._put, q, item)

    def notify(self, user_ids, event: dict) -> None:
        """Thread-safe: callable from sync route handlers and the scheduler."""
        with self._lock:
            targets = [q for uid in set(user_ids) for _, q in self._subs.get(uid, ())]
        self._dispatch(targets, event)

    def close_session(self, session_hash: str) -> None:
        """Logout: end any stream opened with this session."""
        with self._lock:
            targets = [q for subs in self._subs.values() for sh, q in subs if sh == session_hash]
        self._dispatch(targets, None)
