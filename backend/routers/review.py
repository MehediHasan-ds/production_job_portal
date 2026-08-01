from fastapi import APIRouter, Query

from config import Settings
from db.models import ApplicationStatus
from dependencies import RecruiterDep, RedisDep, SessionDep, SettingsDep
from schemas.review import ReviewItemOut, ReviewListOut, ReviewUpdate
from services import application_review as review_service
from services.notifications import enqueue_status_update

router = APIRouter(prefix="/recruiters/jobs", tags=["recruiters"])


@router.get("/{job_id}/applications", response_model=ReviewListOut)
async def list_applications(
    job_id: int,
    recruiter: RecruiterDep,
    session: SessionDep,
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
    status: ApplicationStatus | None = None,
) -> ReviewListOut:
    items, next_cursor = await review_service.list_applications(
        session, recruiter.id, job_id, limit, cursor, status
    )
    return ReviewListOut(
        items=[ReviewItemOut.from_application(app) for app in items],
        next_cursor=next_cursor,
    )


@router.patch("/{job_id}/applications/{application_id}", response_model=ReviewItemOut)
async def update_application(
    job_id: int,
    application_id: int,
    body: ReviewUpdate,
    recruiter: RecruiterDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> ReviewItemOut:
    application, status_changed = await review_service.update_application(
        session,
        recruiter.id,
        job_id,
        application_id,
        body.status,
        body.notes,
    )
    if status_changed:
        await enqueue_status_update(
            redis,
            settings,
            application.candidate.email,
            application.candidate.full_name,
            application.job.title,
            application.status.value,
        )
    return ReviewItemOut.from_application(application)
