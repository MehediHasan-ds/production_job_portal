from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from db.models import JobStatus


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1)
    location: str | None = None
    salary_range: str | None = None


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    location: str | None = None
    salary_range: str | None = None
    status: JobStatus | None = None


class JobAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    recruiter_id: int
    title: str
    description: str
    location: str | None
    salary_range: str | None
    status: JobStatus
    created_at: datetime
    updated_at: datetime


class JobListOut(BaseModel):
    items: list[JobAdminOut]
    next_cursor: str | None
