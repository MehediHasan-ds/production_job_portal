import uuid

from sqlalchemy import select, tuple_
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.exceptions import ConflictError, NotFoundError
from db.models import Application, ApplicationStatus, Candidate, Job, JobStatus
from services.jobs import decode_cursor, encode_cursor


async def list_open_jobs(
    session: AsyncSession,
    limit: int,
    cursor: str | None,
) -> tuple[list[Job], str | None]:
    stmt = select(Job).where(Job.status == JobStatus.open)
    key = decode_cursor(cursor)
    if key is not None:
        created_at, id_ = key
        stmt = stmt.where(tuple_(Job.created_at, Job.id) < (created_at, id_))
    stmt = stmt.order_by(Job.created_at.desc(), Job.id.desc()).limit(limit + 1)
    rows = list((await session.scalars(stmt)).all())
    next_cursor = None
    if len(rows) > limit:
        rows = rows[:limit]
        last = rows[-1]
        next_cursor = encode_cursor(last.created_at, last.id)
    return rows, next_cursor


async def apply(
    session: AsyncSession,
    job_public_id: uuid.UUID,
    name: str,
    email: str,
    resume_url: str,
    phone: str,
    current_location: str,
    linkedin_url: str,
    portfolio_url: str,
    cover_letter: str,
) -> tuple[Application, str, bool, int, str | None]:
    job = await session.scalar(select(Job).where(Job.public_id == job_public_id))
    if job is None:
        raise NotFoundError("job not found")
    if job.status != JobStatus.open:
        raise ConflictError("this job is no longer accepting applications")

    candidate_stmt = (
        pg_insert(Candidate)
        .values(
            email=email,
            full_name=name,
            resume_url=resume_url,
            phone=phone,
            current_location=current_location,
            linkedin_url=linkedin_url,
            portfolio_url=portfolio_url or None,
        )
        .on_conflict_do_update(
            index_elements=["email"],
            set_={
                "full_name": name,
                "resume_url": resume_url,
                "phone": phone,
                "current_location": current_location,
                "linkedin_url": linkedin_url,
                "portfolio_url": portfolio_url or None,
            },
        )
        .returning(Candidate.id, Candidate.password_hash)
    )
    candidate_id, existing_password_hash = (
        await session.execute(candidate_stmt)
    ).one()

    app_stmt = (
        pg_insert(Application)
        .values(
            job_id=job.id,
            candidate_id=candidate_id,
            status=ApplicationStatus.submitted,
            cover_letter=cover_letter,
        )
        .on_conflict_do_nothing(index_elements=["candidate_id", "job_id"])
        .returning(Application.id)
    )
    app_id = (await session.execute(app_stmt)).scalar_one_or_none()
    created = app_id is not None
    if app_id is None:
        application = await session.scalar(
            select(Application)
            .where(
                Application.candidate_id == candidate_id,
                Application.job_id == job.id,
            )
            .options(selectinload(Application.job))
        )
    else:
        application = await session.scalar(
            select(Application)
            .where(Application.id == app_id)
            .options(selectinload(Application.job))
        )
    if application is None:
        raise NotFoundError("application no longer exists")
    return application, job.title, created, candidate_id, existing_password_hash


async def get_candidate_applications(
    session: AsyncSession, email: str
) -> list[Application]:
    candidate = await session.scalar(select(Candidate).where(Candidate.email == email))
    if candidate is None:
        return []
    stmt = (
        select(Application)
        .where(Application.candidate_id == candidate.id)
        .options(selectinload(Application.job))
        .order_by(Application.created_at.desc())
    )
    return list((await session.scalars(stmt)).all())
