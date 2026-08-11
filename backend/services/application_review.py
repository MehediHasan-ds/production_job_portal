import uuid
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.exceptions import NotFoundError
from db.models import Application, ApplicationStatus, Job
from services.jobs import decode_cursor, encode_cursor


async def _get_owned_job(
    session: AsyncSession, recruiter_id: int, job_public_id: uuid.UUID
) -> Job:
    job = await session.scalar(select(Job).where(Job.public_id == job_public_id))
    
    
    if job is None or job.recruiter_id != recruiter_id:
        raise NotFoundError("job not found")
    return job


async def list_applications(
    session: AsyncSession,
    recruiter_id: int,
    limit: int,
    cursor: str | None,
    status: ApplicationStatus | None = None,
    job_public_id: uuid.UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> tuple[list[Application], str | None, str | None, int]:
    if job_public_id is not None:
        job = await _get_owned_job(session, recruiter_id, job_public_id)
        predicate = Application.job_id == job.id
    else:
        
        
        owned = select(Job.id).where(Job.recruiter_id == recruiter_id)
        predicate = Application.job_id.in_(owned)
    if status is not None:
        predicate &= Application.status == status
    if date_from is not None:
        predicate &= Application.created_at >= datetime(
            date_from.year, date_from.month, date_from.day, tzinfo=timezone.utc
        )
    if date_to is not None:
        day_after = date_to + timedelta(days=1)
        predicate &= Application.created_at < datetime(
            day_after.year, day_after.month, day_after.day, tzinfo=timezone.utc
        )

    total = await session.scalar(
        select(func.count()).select_from(Application).where(predicate)
    )

    base = (
        select(Application)
        .options(
            selectinload(Application.candidate),
            selectinload(Application.job),
        )
        .where(predicate)
    )

    
    
    
    
    if cursor is not None and cursor.startswith("P:"):
        key = decode_cursor(cursor[2:])
        if key is not None:
            created_at, id_ = key
            stmt = (
                base.where(tuple_(Application.created_at, Application.id) > (created_at, id_))
                .order_by(Application.created_at.asc(), Application.id.asc())
                .limit(limit + 1)
            )
            rows_asc = list((await session.scalars(stmt)).all())
            rows = list(reversed(rows_asc[:limit]))
            prev_cursor = None
            if len(rows_asc) > limit:
                boundary = rows_asc[limit - 1]
                prev_cursor = "P:" + encode_cursor(boundary.created_at, boundary.id)
            next_cursor = None
            if rows:
                last = rows[-1]
                next_cursor = encode_cursor(last.created_at, last.id)
            return rows, prev_cursor, next_cursor, total
        cursor = None

    stmt = base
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

    
    
    prev_cursor = None
    if rows:
        first = rows[0]
        newer = await session.scalar(
            select(Application.id)
            .where(predicate)
            .where(
                tuple_(Application.created_at, Application.id)
                > (first.created_at, first.id)
            )
            .limit(1)
        )
        if newer is not None:
            prev_cursor = "P:" + encode_cursor(first.created_at, first.id)

    return rows, prev_cursor, next_cursor, total or 0


async def update_application(
    session: AsyncSession,
    recruiter_id: int,
    job_public_id: uuid.UUID,
    application_public_id: uuid.UUID,
    status: ApplicationStatus | None,
    notes: str | None,
) -> tuple[Application, bool]:
    job = await _get_owned_job(session, recruiter_id, job_public_id)
    application = await session.scalar(
        select(Application).where(
            Application.public_id == application_public_id,
            Application.job_id == job.id,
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
    
    
    updated = await session.scalar(
        select(Application)
        .where(Application.id == application.id)
        .options(
            selectinload(Application.candidate),
            selectinload(Application.job),
        )
    )
    return updated, status_changed
