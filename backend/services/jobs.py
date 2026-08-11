import base64
import json
import uuid
from datetime import datetime

from sqlalchemy import select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import DomainError, NotFoundError
from core.jd_catalog import build_sections, project_columns
from db.models import Job
from schemas.jobs_admin import JobCreate, JobSectionIn, JobUpdate


def _normalize_sections(
    sections: list[JobSectionIn],
) -> list[dict[str, object]]:
    try:
        return build_sections([s.model_dump() for s in sections])
    except ValueError as exc:
        raise DomainError(str(exc)) from None


def _apply_sections(job: Job, sections: list[JobSectionIn]) -> None:
    """Structured JD is the source of truth: store it and project the legacy
    card columns (hidden location/salary project to None so they stay off the
    public card and detail fallback)."""
    built = _normalize_sections(sections)
    description, location, salary_range = project_columns(built)
    job.sections = built
    job.description = description
    job.location = location
    job.salary_range = salary_range


def encode_cursor(created_at: datetime, id_: int) -> str:
    payload = json.dumps({"c": created_at.isoformat(), "i": id_})
    return base64.urlsafe_b64encode(payload.encode()).decode()


def decode_cursor(cursor: str | None) -> tuple[datetime, int] | None:
    if not cursor:
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(cursor.encode()))
        return datetime.fromisoformat(data["c"]), int(data["i"])
    except (ValueError, KeyError, TypeError):
        return None


async def create_job(
    session: AsyncSession, recruiter_id: int, data: JobCreate
) -> Job:
    job = Job(recruiter_id=recruiter_id, title=data.title)
    if data.job_sections is not None:
        _apply_sections(job, data.job_sections)
    else:
        job.description = data.description
        job.location = data.location
        job.salary_range = data.salary_range
    session.add(job)
    await session.flush()
    return job


async def get_owned_job(
    session: AsyncSession, recruiter_id: int, job_id: int
) -> Job:
    job = await session.get(Job, job_id)
    if job is None or job.recruiter_id != recruiter_id:
        raise NotFoundError("job not found")
    return job


async def get_owned_job_by_public_id(
    session: AsyncSession, recruiter_id: int, public_id: uuid.UUID
) -> Job:
    job = await session.scalar(select(Job).where(Job.public_id == public_id))
    if job is None or job.recruiter_id != recruiter_id:
        raise NotFoundError("job not found")
    return job


async def get_public_job(
    session: AsyncSession, public_id: uuid.UUID
) -> Job:
    job = await session.scalar(select(Job).where(Job.public_id == public_id))
    if job is None:
        raise NotFoundError("job not found")
    return job


async def list_recruiter_jobs(
    session: AsyncSession,
    recruiter_id: int,
    limit: int,
    cursor: str | None,
) -> tuple[list[Job], str | None]:
    stmt = select(Job).where(Job.recruiter_id == recruiter_id)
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


async def update_job(session: AsyncSession, job: Job, data: JobUpdate) -> Job:
    payload = data.model_dump(exclude_unset=True)
    if data.job_sections is not None:
        
        
        _apply_sections(job, data.job_sections)
        for field in ("job_sections", "description", "location", "salary_range"):
            payload.pop(field, None)
    else:
        payload.pop("job_sections", None)
    for field, value in payload.items():
        setattr(job, field, value)
    await session.flush()
    
    
    await session.refresh(job)
    return job
