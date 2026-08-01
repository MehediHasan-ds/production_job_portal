import asyncio
import random

import redis.asyncio as aioredis


def jobs_cache_key(cursor: str) -> str:
    return f"jobs:list:{cursor}"


# Per-process lock per cache key so concurrent misses (cold cache, Redis
# recovery) coalesce into one DB fetch instead of a stampede. Bounded by the
# number of distinct page cursors, which is small.
_jobs_page_locks: dict[str, asyncio.Lock] = {}


def jobs_page_lock(cursor: str) -> asyncio.Lock:
    key = jobs_cache_key(cursor)
    lock = _jobs_page_locks.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _jobs_page_locks[key] = lock
    return lock


async def get_jobs_page(redis: aioredis.Redis, cursor: str) -> str | None:
    return await redis.get(jobs_cache_key(cursor))


async def set_jobs_page(
    redis: aioredis.Redis, cursor: str, payload: str, ttl_seconds: int
) -> None:
    # Jittered TTL spreads expiries so a hot page isn't a stampede on the DB.
    ttl = max(1, int(ttl_seconds * random.uniform(0.75, 1.0)))
    await redis.set(jobs_cache_key(cursor), payload, ex=ttl)


async def invalidate_jobs_cache(redis: aioredis.Redis) -> None:
    async for key in redis.scan_iter("jobs:list:*"):
        await redis.delete(key)
