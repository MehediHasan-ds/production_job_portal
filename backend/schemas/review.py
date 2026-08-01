from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from db.models import Application, ApplicationStatus


class ReviewItemOut(BaseModel):
    id: int
    job_id: int
    candidate_id: int
    candidate_name: str
    candidate_email: EmailStr
    resume_url: str
    status: ApplicationStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_application(cls, app: Application) -> "ReviewItemOut":
        return cls(
            id=app.id,
            job_id=app.job_id,
            candidate_id=app.candidate_id,
            candidate_name=app.candidate.full_name,
            candidate_email=app.candidate.email,
            resume_url=app.candidate.resume_url,
            status=app.status,
            notes=app.notes,
            created_at=app.created_at,
            updated_at=app.updated_at,
        )


class ReviewListOut(BaseModel):
    items: list[ReviewItemOut]
    next_cursor: str | None


class ReviewUpdate(BaseModel):
    status: ApplicationStatus | None = None
    notes: str | None = Field(default=None, max_length=2000)
