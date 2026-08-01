import asyncio

from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from config import Settings
from core.exceptions import TooManyRequestsError, UnauthorizedError
from core.security import new_session_token, verify_password
from db.models import Recruiter
from dependencies import RecruiterDep, RedisDep, SessionDep, SettingsDep
from schemas.auth import LoginRequest, RecruiterOut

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


@router.post("/login", response_model=RecruiterOut)
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> Recruiter:
    ip = request.client.host if request.client else "unknown"
    await _check_login_rate_limit(redis, settings, ip)
    email = body.email.lower()
    recruiter = await session.scalar(select(Recruiter).where(Recruiter.email == email))
    if recruiter is None or not await asyncio.to_thread(
        verify_password, body.password, recruiter.password_hash
    ):
        raise UnauthorizedError("invalid email or password")
    token = new_session_token()
    await redis.set(f"session:{token}", str(recruiter.id), ex=settings.session_ttl_seconds)
    response.set_cookie(
        settings.session_cookie_name,
        token,
        httponly=True,
        samesite="lax",
        max_age=settings.session_ttl_seconds,
        secure=settings.app_env == "production",
    )
    return recruiter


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
    response.delete_cookie(settings.session_cookie_name)
    return {"detail": "logged out"}


@router.get("/me", response_model=RecruiterOut)
async def me(recruiter: RecruiterDep) -> Recruiter:
    return recruiter
