import asyncio
from concurrent.futures import ThreadPoolExecutor


class HashScheduler:
    # PBKDF2 releases the GIL, so threads give real multi-core parallelism.
    def __init__(
        self, total_slots: int, candidate_budget: int, recruiter_budget: int
    ) -> None:
        self._total = asyncio.Semaphore(total_slots)
        self._candidate = asyncio.Semaphore(candidate_budget)
        self._recruiter = asyncio.Semaphore(recruiter_budget)
        self._pending_logins = 0
        self._lock = asyncio.Lock()
        self._executor = ThreadPoolExecutor(
            max_workers=total_slots, thread_name_prefix="hash-pool"
        )

    async def login(self, is_candidate: bool, fn, *args):
        # Logins pre-empt registration work for their class budget.
        async with self._candidate if is_candidate else self._recruiter:
            async with self._lock:
                self._pending_logins += 1
            try:
                async with self._total:
                    return await asyncio.get_running_loop().run_in_executor(
                        self._executor, fn, *args
                    )
            finally:
                async with self._lock:
                    self._pending_logins -= 1

    async def try_register(self, fn, *args):
        # Registration fills leftover capacity only. None means login traffic.
        async with self._lock:
            if self._pending_logins or self._total.locked():
                return None
            await self._total.acquire()
        try:
            return await asyncio.get_running_loop().run_in_executor(
                self._executor, fn, *args
            )
        finally:
            self._total.release()

    async def shutdown(self) -> None:
        self._executor.shutdown(wait=False)
