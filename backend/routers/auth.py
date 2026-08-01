from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from config import Settings
from core.exceptions import LockedError, TooManyRequestsError, UnauthorizedError
from core.security import new_session_token, verify_password
from db.models import Candidate, Recruiter
from dependencies import (
    CandidateDep,
    HashSchedulerDep,
    RecruiterDep,
    RedisDep,
    SessionDep,
    SettingsDep,
)
from schemas.auth import (
    CandidateLoginRequest,
    CandidateOut,
    LoginRequest,
    RecruiterOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


async def _check_login_rate_limit(
    redis: RedisDep, settings: Settings, ip: str
) -> None:
    key = f"rate:login:{ip}"
    count = await redis.incr(key)
    if count == 1:
        await redis.expire(key, 60)
    if count > settings.login_rate_limit_per_minute:
        raise TooManyRequestsError("too many login attempts")


def _set_session_cookie(
    response: Response, settings: Settings, token: str
) -> None:
    response.set_cookie(
        settings.session_cookie_name,
        token,
        httponly=True,
        samesite="lax",
        max_age=settings.session_ttl_seconds,
        secure=settings.app_env == "production",
    )


@router.post("/login", response_model=RecruiterOut)
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
    scheduler: HashSchedulerDep,
) -> Recruiter:
    ip = request.client.host if request.client else "unknown"
    await _check_login_rate_limit(redis, settings, ip)
    email = body.email.lower()
    recruiter = await session.scalar(select(Recruiter).where(Recruiter.email == email))
    if recruiter is None or not await scheduler.login(
        False, verify_password, body.password, recruiter.password_hash
    ):
        raise UnauthorizedError("invalid email or password")
    token = new_session_token()
    await redis.set(f"session:{token}", str(recruiter.id), ex=settings.session_ttl_seconds)
    _set_session_cookie(response, settings, token)
    return recruiter


@router.post("/candidate/login", response_model=CandidateOut)
async def candidate_login(
    body: CandidateLoginRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
    scheduler: HashSchedulerDep,
) -> Candidate:
    ip = request.client.host if request.client else "unknown"
    await _check_login_rate_limit(redis, settings, ip)
    email = body.email.lower()
    candidate = await session.scalar(select(Candidate).where(Candidate.email == email))
    if candidate is None:
        raise UnauthorizedError("invalid email or password")
    if candidate.password_hash is None:
        raise LockedError(
            "account is still being activated, try again shortly",
            retry_after_seconds=5,
        )
    if not await scheduler.login(
        True, verify_password, body.password, candidate.password_hash
    ):
        raise UnauthorizedError("invalid email or password")
    token = new_session_token()
    await redis.set(
        f"candidate_session:{token}", str(candidate.id), ex=settings.session_ttl_seconds
    )
    _set_session_cookie(response, settings, token)
    return candidate


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    redis: RedisDep,
    settings: SettingsDep,
) -> dict[str, str]:
    token = request.cookies.get(settings.session_cookie_name)
    if token:
        await redis.delete(f"session:{token}")
        await redis.delete(f"candidate_session:{token}")
    response.delete_cookie(settings.session_cookie_name)
    return {"detail": "logged out"}


@router.get("/me", response_model=RecruiterOut)
async def me(recruiter: RecruiterDep) -> Recruiter:
    return recruiter


@router.get("/candidate/me", response_model=CandidateOut)
async def candidate_me(candidate: CandidateDep) -> Candidate:
    return candidate
