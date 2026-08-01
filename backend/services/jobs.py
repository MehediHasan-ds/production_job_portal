import base64
import json
from datetime import datetime

from sqlalchemy import select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import NotFoundError
from db.models import Job
from schemas.jobs_admin import JobCreate, JobUpdate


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
    job = Job(recruiter_id=recruiter_id, **data.model_dump())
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
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(job, field, value)
    await session.flush()
    # Server-side updated_at is generated on UPDATE; fetch it eagerly so the
    # response serializer never triggers a lazy async load.
    await session.refresh(job)
    return job
