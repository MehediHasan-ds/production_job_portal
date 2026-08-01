from typing import Annotated

from fastapi import Depends, Request
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from config import Settings, get_settings
from core.exceptions import UnauthorizedError
from core.hashpool import HashScheduler
from db.models import Candidate, Recruiter


def get_session_factory(request: Request):
    return request.app.state.session_factory


def get_redis(request: Request) -> Redis:
    return request.app.state.redis


def get_hash_scheduler(request: Request) -> HashScheduler:
    return request.app.state.hash_scheduler


async def get_session(request: Request) -> AsyncSession:
    factory = request.app.state.session_factory
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def get_current_recruiter(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
    redis: Annotated[Redis, Depends(get_redis)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Recruiter:
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise UnauthorizedError("not authenticated")
    raw_id = await redis.get(f"session:{token}")
    if raw_id is None:
        raise UnauthorizedError("session expired")
    try:
        recruiter_id = int(raw_id)
    except (TypeError, ValueError):
        raise UnauthorizedError("session expired") from None
    recruiter = await session.get(Recruiter, recruiter_id)
    if recruiter is None:
        raise UnauthorizedError("not authenticated")
    return recruiter


async def get_current_candidate(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
    redis: Annotated[Redis, Depends(get_redis)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Candidate:
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise UnauthorizedError("not authenticated")
    raw_id = await redis.get(f"candidate_session:{token}")
    if raw_id is None:
        raise UnauthorizedError("session expired")
    try:
        candidate_id = int(raw_id)
    except (TypeError, ValueError):
        raise UnauthorizedError("session expired") from None
    candidate = await session.get(Candidate, candidate_id)
    if candidate is None:
        raise UnauthorizedError("not authenticated")
    return candidate


SettingsDep = Annotated[Settings, Depends(get_settings)]
RedisDep = Annotated[Redis, Depends(get_redis)]
SessionDep = Annotated[AsyncSession, Depends(get_session)]
RecruiterDep = Annotated[Recruiter, Depends(get_current_recruiter)]
CandidateDep = Annotated[Candidate, Depends(get_current_candidate)]
HashSchedulerDep = Annotated[HashScheduler, Depends(get_hash_scheduler)]
