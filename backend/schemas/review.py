from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from db.models import Application, ApplicationStatus


class ReviewItemOut(BaseModel):
    id: int
    public_id: UUID
    job_id: int
    job_public_id: UUID
    candidate_id: int
    candidate_public_id: UUID
    candidate_name: str
    candidate_email: EmailStr
    job_title: str
    resume_url: str
    candidate_phone: str | None
    candidate_location: str | None
    linkedin_url: str | None
    portfolio_url: str | None
    cover_letter: str | None
    status: ApplicationStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_application(cls, app: Application) -> "ReviewItemOut":
        return cls(
            id=app.id,
            public_id=app.public_id,
            job_id=app.job_id,
            job_public_id=app.job.public_id,
            candidate_id=app.candidate_id,
            candidate_public_id=app.candidate.public_id,
            candidate_name=app.candidate.full_name,
            candidate_email=app.candidate.email,
            job_title=app.job.title,
            resume_url=app.candidate.resume_url,
            candidate_phone=app.candidate.phone,
            candidate_location=app.candidate.current_location,
            linkedin_url=app.candidate.linkedin_url,
            portfolio_url=app.candidate.portfolio_url,
            cover_letter=app.cover_letter,
            status=app.status,
            notes=app.notes,
            created_at=app.created_at,
            updated_at=app.updated_at,
        )


class ReviewListOut(BaseModel):
    items: list[ReviewItemOut]
    prev_cursor: str | None
    next_cursor: str | None
    total: int


class ReviewUpdate(BaseModel):
    status: ApplicationStatus | None = None
    notes: str | None = Field(default=None, max_length=2000)
