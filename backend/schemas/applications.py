from datetime import datetime
from urllib.parse import urlparse

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from db.models import ApplicationStatus


class ApplyRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    resume_url: str = Field(max_length=1024)
    password: str = Field(min_length=8, max_length=128)
    password_confirm: str = Field(min_length=8, max_length=128)

    @field_validator("resume_url")
    @classmethod
    def validate_resume_url(cls, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError("resume_url must be an absolute http/https URL")
        return value

    @model_validator(mode="after")
    def passwords_match(self) -> "ApplyRequest":
        if self.password != self.password_confirm:
            raise ValueError("passwords do not match")
        return self


class ApplicationOut(BaseModel):
    id: int
    job_id: int
    job_title: str
    status: ApplicationStatus
    created_at: datetime
    updated_at: datetime


class ApplicationStatusOut(BaseModel):
    job_id: int
    job_title: str
    status: ApplicationStatus
    updated_at: datetime
