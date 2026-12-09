"""Small in-memory guards so a public link cannot burn the free tier."""
from __future__ import annotations

import threading
import time
from collections import deque
from datetime import datetime, timezone


class Limiter:
    def __init__(self, per_minute: int, daily_cap: int):
        self.per_minute = max(1, per_minute)
        self.daily_cap = max(1, daily_cap)
        self._hits: dict[str, deque[float]] = {}
        self._day = datetime.now(timezone.utc).date().isoformat()
        self._day_count = 0
        self._lock = threading.Lock()

    def _roll_day(self) -> None:
        today = datetime.now(timezone.utc).date().isoformat()
        if today != self._day:
            self._day = today
            self._day_count = 0

    def check(self, client: str) -> tuple[bool, int, str]:
        """Returns (allowed, retry_after_seconds, reason)."""
        now = time.monotonic()
        with self._lock:
            self._roll_day()
            if self._day_count >= self.daily_cap:
                return False, 3600, "daily"
            window = self._hits.setdefault(client, deque())
            while window and now - window[0] > 60.0:
                window.popleft()
            if len(window) >= self.per_minute:
                retry = int(60 - (now - window[0])) + 1
                return False, max(retry, 1), "minute"
            window.append(now)
            self._day_count += 1
            return True, 0, ""

    def remaining_today(self) -> int:
        with self._lock:
            self._roll_day()
            return max(0, self.daily_cap - self._day_count)
