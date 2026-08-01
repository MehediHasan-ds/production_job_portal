from sqlalchemy import select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.exceptions import NotFoundError
from db.models import Application, ApplicationStatus, Job
from services.jobs import decode_cursor, encode_cursor


async def _get_owned_job(
    session: AsyncSession, recruiter_id: int, job_id: int
) -> Job:
    job = await session.get(Job, job_id)
    # IDOR guard: a job owned by another recruiter is indistinguishable from a
    # missing one, so candidate data never leaks across employers.
    if job is None or job.recruiter_id != recruiter_id:
        raise NotFoundError("job not found")
    return job


async def list_applications(
    session: AsyncSession,
    recruiter_id: int,
    job_id: int,
    limit: int,
    cursor: str | None,
    status: ApplicationStatus | None,
) -> tuple[list[Application], str | None]:
    await _get_owned_job(session, recruiter_id, job_id)
    stmt = (
        select(Application)
        .options(selectinload(Application.candidate))
        .where(Application.job_id == job_id)
    )
    if status is not None:
        stmt = stmt.where(Application.status == status)
    key = decode_cursor(cursor)
    if key is not None:
        created_at, id_ = key
        stmt = stmt.where(
            tuple_(Application.created_at, Application.id) < (created_at, id_)
        )
    stmt = stmt.order_by(
        Application.created_at.desc(), Application.id.desc()
    ).limit(limit + 1)
    rows = list((await session.scalars(stmt)).all())
    next_cursor = None
    if len(rows) > limit:
        rows = rows[:limit]
        last = rows[-1]
        next_cursor = encode_cursor(last.created_at, last.id)
    return rows, next_cursor


async def update_application(
    session: AsyncSession,
    recruiter_id: int,
    job_id: int,
    application_id: int,
    status: ApplicationStatus | None,
    notes: str | None,
) -> tuple[Application, bool]:
    await _get_owned_job(session, recruiter_id, job_id)
    application = await session.scalar(
        select(Application).where(
            Application.id == application_id,
            Application.job_id == job_id,
        )
    )
    if application is None:
        raise NotFoundError("application not found")
    status_changed = status is not None and status != application.status
    if status is not None:
        application.status = status
    if notes is not None:
        application.notes = notes
    await session.flush()
    # Re-select with candidate + job eager-loaded: refresh() would expire the
    # relationships and trigger a lazy load (MissingGreenlet) on serialization.
    updated = await session.scalar(
        select(Application)
        .where(Application.id == application.id)
        .options(
            selectinload(Application.candidate),
            selectinload(Application.job),
        )
    )
    return updated, status_changed
