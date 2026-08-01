import asyncio

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from config import Settings
from core.hashpool import HashScheduler
from core.security import hash_password
from db.models import Candidate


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
    session: AsyncSession, candidate_id: int, password_hash: str
) -> None:
    # Only the first hash sticks, so re-applying cannot reset an existing account.
    await session.execute(
        update(Candidate)
        .where(
            Candidate.id == candidate_id,
            Candidate.password_hash.is_(None),
        )
        .values(password_hash=password_hash)
    )
