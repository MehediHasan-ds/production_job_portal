import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, Query, Request, Response
from fastapi.responses import FileResponse
from pydantic import EmailStr

from cache import get_jobs_page, jobs_page_lock, set_jobs_page
from config import Settings
from core.exceptions import NotFoundError, TooManyRequestsError
from dependencies import (
    CandidateDep,
    RedisDep,
    SessionDep,
    SettingsDep,
)
from schemas.applications import (
    ApplicationOut,
    ApplicationStatusOut,
    ApplyRequest,
)
from schemas.jobs import JobListPublicOut, JobPublicOut
from services import applications as applications_service
from services import jobs as jobs_service
from services.notifications import enqueue_application_confirmation
from services.registration import enqueue_registration

logger = logging.getLogger(__name__)

router = APIRouter(tags=["candidates"])


async def _check_apply_rate_limit(
    redis: RedisDep, settings: Settings, key_ip: str, key_email: str
) -> None:
    for key in (key_ip, key_email):
        count = await redis.incr(key)
        if count == 1:
            await redis.expire(key, 3600)
        if count > settings.apply_rate_limit_per_hour:
            raise TooManyRequestsError(
                "too many applications, try again later", retry_after_seconds=3600
            )


@router.get("/jobs", response_model=JobListPublicOut)
async def list_jobs(
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
    cursor: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
) -> JobListPublicOut:
    cache_key = cursor or ""
    cached = None
    try:
        cached = await get_jobs_page(redis, cache_key)
    except Exception:
        logger.warning("jobs cache read failed; serving from db", exc_info=True)
    if cached is not None:
        return JobListPublicOut.model_validate_json(cached)
    
    
    async with jobs_page_lock(cache_key):
        try:
            cached = await get_jobs_page(redis, cache_key)
        except Exception:
            cached = None
        if cached is not None:
            return JobListPublicOut.model_validate_json(cached)
        items, next_cursor = await applications_service.list_open_jobs(
            session, limit, cursor
        )
        page = JobListPublicOut(items=items, next_cursor=next_cursor)
        try:
            await set_jobs_page(redis, cache_key, page.model_dump_json(), settings.jobs_cache_ttl_seconds)
        except Exception:
            logger.warning("jobs cache write failed; response served without caching", exc_info=True)
    return page


@router.get("/jobs/{public_id}", response_model=JobPublicOut)
async def get_job(public_id: uuid.UUID, request: Request, session: SessionDep) -> Response:
    
    
    if not request.scope.get("api_request"):
        index_html = (
            Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
        )
        if index_html.exists():
            return FileResponse(index_html)
        raise NotFoundError("job not found")
    return await jobs_service.get_public_job(session, public_id)


@router.post("/jobs/{public_id}/apply", response_model=ApplicationOut, status_code=201)
async def apply(
    public_id: uuid.UUID,
    body: ApplyRequest,
    request: Request,
    response: Response,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> ApplicationOut:
    ip = request.client.host if request.client else "unknown"
    email = body.email.lower()
    await _check_apply_rate_limit(
        redis, settings, f"rate:apply:ip:{ip}", f"rate:apply:email:{email}"
    )
    application, job_title, created, candidate_id, existing_password_hash = (
        await applications_service.apply(
            session,
            public_id,
            body.name,
            email,
            body.resume_url,
            body.phone,
            body.current_location,
            body.linkedin_url,
            body.portfolio_url,
            body.cover_letter,
        )
    )
    if existing_password_hash is None:
        
        
        await enqueue_registration(redis, settings, email, body.password)
    if not created:
        response.status_code = 200
    else:
        await enqueue_application_confirmation(
            redis, settings, email, body.name, job_title
        )
    return ApplicationOut(
        id=application.id,
        public_id=application.public_id,
        job_id=application.job_id,
        job_public_id=application.job.public_id,
        job_title=job_title,
        status=application.status,
        created_at=application.created_at,
        updated_at=application.updated_at,
    )


@router.get("/applications/status", response_model=list[ApplicationStatusOut])
async def application_status(
    session: SessionDep,
    email: EmailStr = Query(...),
) -> list[ApplicationStatusOut]:
    applications = await applications_service.get_candidate_applications(
        session, email.lower()
    )
    return [
        ApplicationStatusOut(
            job_id=app.job_id,
            job_public_id=app.job.public_id,
            job_title=app.job.title,
            status=app.status,
            updated_at=app.updated_at,
        )
        for app in applications
    ]


@router.get("/applications/me", response_model=list[ApplicationStatusOut])
async def my_applications(
    candidate: CandidateDep,
    session: SessionDep,
) -> list[ApplicationStatusOut]:
    applications = await applications_service.get_candidate_applications(
        session, candidate.email
    )
    return [
        ApplicationStatusOut(
            job_id=app.job_id,
            job_public_id=app.job.public_id,
            job_title=app.job.title,
            status=app.status,
            updated_at=app.updated_at,
        )
        for app in applications
    ]
