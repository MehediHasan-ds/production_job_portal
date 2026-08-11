import datetime
from uuid import UUID

from fastapi import APIRouter, Query

from config import Settings
from db.models import ApplicationStatus
from dependencies import RecruiterDep, RedisDep, SessionDep, SettingsDep
from schemas.review import ReviewItemOut, ReviewListOut, ReviewUpdate
from services import application_review as review_service
from services.notifications import enqueue_status_update

router = APIRouter(prefix="/recruiters", tags=["recruiters"])


@router.get("/applications", response_model=ReviewListOut)
async def list_applications(
    recruiter: RecruiterDep,
    session: SessionDep,
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
    status: ApplicationStatus | None = None,
    job_public_id: UUID | None = None,
    date_from: datetime.date | None = None,
    date_to: datetime.date | None = None,
) -> ReviewListOut:
    items, prev_cursor, next_cursor, total = await review_service.list_applications(
        session,
        recruiter.id,
        limit,
        cursor,
        status,
        job_public_id,
        date_from,
        date_to,
    )
    return ReviewListOut(
        items=[ReviewItemOut.from_application(app) for app in items],
        prev_cursor=prev_cursor,
        next_cursor=next_cursor,
        total=total,
    )


@router.patch(
    "/jobs/{job_public_id}/applications/{application_public_id}",
    response_model=ReviewItemOut,
)
async def update_application(
    job_public_id: UUID,
    application_public_id: UUID,
    body: ReviewUpdate,
    recruiter: RecruiterDep,
    session: SessionDep,
    redis: RedisDep,
    settings: SettingsDep,
) -> ReviewItemOut:
    application, status_changed = await review_service.update_application(
        session,
        recruiter.id,
        job_public_id,
        application_public_id,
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
            application.notes,
        )
    return ReviewItemOut.from_application(application)
