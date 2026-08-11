from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from db.models import JobStatus


class JobSectionIn(BaseModel):
    key: str = Field(min_length=1, max_length=64)
    content: str = ""
    
    visible: bool | None = None


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    job_sections: list[JobSectionIn] | None = None
    
    
    description: str | None = None
    location: str | None = None
    salary_range: str | None = None

    @model_validator(mode="after")
    def require_legacy_description(self) -> "JobCreate":
        if self.job_sections is None and not (self.description or "").strip():
            raise ValueError(
                "description is required when job sections are not provided"
            )
        return self


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    job_sections: list[JobSectionIn] | None = None
    description: str | None = None
    location: str | None = None
    salary_range: str | None = None
    status: JobStatus | None = None


class JobSectionAdminOut(BaseModel):
    key: str
    label: str
    content: str
    required: bool
    visible: bool
    order: int


class JobAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_id: UUID
    recruiter_id: int
    title: str
    description: str
    location: str | None
    salary_range: str | None
    
    sections: list[JobSectionAdminOut] | None = None
    status: JobStatus
    created_at: datetime
    updated_at: datetime


class JobListOut(BaseModel):
    items: list[JobAdminOut]
    next_cursor: str | None
