from uuid import UUID

from fastapi import APIRouter, Query

from cache import invalidate_jobs_cache
from db.models import Job, Recruiter
from dependencies import RecruiterDep, RedisDep, SessionDep
from schemas.jobs_admin import JobAdminOut, JobCreate, JobListOut, JobUpdate
from services import jobs as jobs_service

router = APIRouter(prefix="/recruiters", tags=["recruiters"])


@router.get("/jobs", response_model=JobListOut)
async def list_jobs(
    recruiter: RecruiterDep,
    session: SessionDep,
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
) -> JobListOut:
    items, next_cursor = await jobs_service.list_recruiter_jobs(
        session, recruiter.id, limit, cursor
    )
    return JobListOut(items=items, next_cursor=next_cursor)


@router.post("/jobs", response_model=JobAdminOut, status_code=201)
async def create_job(
    body: JobCreate,
    recruiter: RecruiterDep,
    session: SessionDep,
    redis: RedisDep,
) -> Job:
    job = await jobs_service.create_job(session, recruiter.id, body)
    await invalidate_jobs_cache(redis)
    return job


@router.get("/jobs/{public_id}", response_model=JobAdminOut)
async def get_job(
    public_id: UUID, recruiter: RecruiterDep, session: SessionDep
) -> Job:
    return await jobs_service.get_owned_job_by_public_id(session, recruiter.id, public_id)


@router.patch("/jobs/{public_id}", response_model=JobAdminOut)
async def update_job(
    public_id: UUID,
    body: JobUpdate,
    recruiter: RecruiterDep,
    session: SessionDep,
    redis: RedisDep,
) -> Job:
    job = await jobs_service.get_owned_job_by_public_id(session, recruiter.id, public_id)
    await jobs_service.update_job(session, job, body)
    await invalidate_jobs_cache(redis)
    return job
