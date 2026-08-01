import redis.asyncio as aioredis


def jobs_cache_key(cursor: str) -> str:
    return f"jobs:list:{cursor}"


async def get_jobs_page(redis: aioredis.Redis, cursor: str) -> str | None:
    return await redis.get(jobs_cache_key(cursor))


async def set_jobs_page(
    redis: aioredis.Redis, cursor: str, payload: str, ttl_seconds: int
) -> None:
    await redis.set(jobs_cache_key(cursor), payload, ex=ttl_seconds)


async def invalidate_jobs_cache(redis: aioredis.Redis) -> None:
    async for key in redis.scan_iter("jobs:list:*"):
        await redis.delete(key)
