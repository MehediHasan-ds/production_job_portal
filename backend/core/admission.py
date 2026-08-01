import asyncio
from collections import deque


class Doorman:
    """Per-feature admission gate: a reserved inside budget, a bounded FIFO
    wait queue with a drain-matched TTL, and a hard rejection past the queue."""

    def __init__(self, inside_capacity: int, queue_capacity: int, ttl_seconds: float) -> None:
        self._inside_capacity = inside_capacity
        self._queue_capacity = queue_capacity
        self._ttl = ttl_seconds
        self._inside = 0
        self._queue: deque[asyncio.Future[None]] = deque()

    async def admit(self) -> bool:
        if self._inside < self._inside_capacity:
            self._inside += 1
            return True
        if self._queue_capacity == 0 or len(self._queue) >= self._queue_capacity:
            return False
        fut: asyncio.Future[None] = asyncio.get_running_loop().create_future()
        self._queue.append(fut)
        try:
            await asyncio.wait_for(fut, timeout=self._ttl)
        except asyncio.TimeoutError:
            if fut in self._queue:
                self._queue.remove(fut)
            return False
        return True

    def release(self) -> None:
        if self._queue:
            fut = self._queue.popleft()
            if not fut.done():
                fut.set_result(None)
            else:
                self._inside -= 1
        else:
            self._inside -= 1
