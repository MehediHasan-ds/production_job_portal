import asyncio
import json
import logging

from redis.asyncio import Redis
from redis.exceptions import TimeoutError as RedisTimeoutError
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from config import Settings
from core.hashpool import HashScheduler
from core.security import hash_password
from db.models import Candidate

logger = logging.getLogger(__name__)


async def hash_password_for_registration(
    scheduler: HashScheduler, settings: Settings, password: str
) -> str:
    # Waits for a free hash slot; login traffic delays registrations, never starves logins.
    while True:
        hashed = await scheduler.try_register(
            hash_password, password, settings.password_hash_iterations
        )
        if hashed is not None:
            return hashed
        await asyncio.sleep(0.1)


async def set_candidate_password(
    session: AsyncSession, email: str, password_hash: str
) -> None:
    # Only the first hash sticks, so re-applying cannot reset an existing account.
    await session.execute(
        update(Candidate)
        .where(
            Candidate.email == email,
            Candidate.password_hash.is_(None),
        )
        .values(password_hash=password_hash)
    )


async def enqueue_registration(
    redis: Redis, settings: Settings, email: str, password: str
) -> bool:
    # Bounded queue: past the cap the hash job is dropped (counted) and the account
    # stays not-login-enabled; a later re-apply re-enqueues it.
    depth = await redis.llen(settings.registration_queue_name)
    if depth >= settings.registration_queue_max_depth:
        await redis.incr(settings.registration_dropped_counter_name)
        return False
    payload = json.dumps({"email": email, "password": password})
    await redis.lpush(settings.registration_queue_name, payload)
    return True


async def run_registration_worker(
    redis: Redis,
    scheduler: HashScheduler,
    settings: Settings,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    logger.info("registration worker starting")
    while True:
        try:
            item = await redis.brpop(
                settings.registration_queue_name,
                timeout=settings.registration_queue_block_seconds,
            )
        except RedisTimeoutError:
            # Idle block hit the socket timeout; poll again. The client
            # reconnects on read timeout, so the loop stays healthy.
            continue
        if item is None:
            continue
        _, payload = item
        try:
            job = json.loads(payload)
            email = job["email"]
            password = job["password"]
        except (ValueError, KeyError):
            logger.error("dropping malformed registration job")
            continue
        attempts = job.get("attempts", 0) + 1
        try:
            hashed = await hash_password_for_registration(scheduler, settings, password)
            async with session_factory() as session:
                await set_candidate_password(session, email, hashed)
                await session.commit()
        except Exception:
            if attempts >= settings.registration_max_attempts:
                logger.error("dropping registration job for %s after max attempts", email)
                continue
            logger.exception("registration hashing failed, requeueing for %s", email)
            await redis.lpush(
                settings.registration_queue_name,
                json.dumps({**job, "attempts": attempts}),
            )
            await asyncio.sleep(1)
