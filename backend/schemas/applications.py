from datetime import datetime
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from db.models import ApplicationStatus


def _validate_absolute_url(value: str) -> str:
    if not value.strip():
        return value
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("must be an absolute http/https URL")
    return value


class ApplyRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=40)
    current_location: str = Field(min_length=1, max_length=255)
    resume_url: str = Field(min_length=1, max_length=1024)
    cover_letter: str = Field(default="", max_length=5000)
    linkedin_url: str = Field(min_length=1, max_length=1024)
    portfolio_url: str = Field(default="", max_length=1024)
    password: str = Field(min_length=8, max_length=128)
    password_confirm: str = Field(min_length=8, max_length=128)

    @field_validator("resume_url", "linkedin_url", "portfolio_url")
    @classmethod
    def validate_url_field(cls, v: str) -> str:
        return _validate_absolute_url(v)

    @model_validator(mode="after")
    def passwords_match(self) -> "ApplyRequest":
        if self.password != self.password_confirm:
            raise ValueError("passwords do not match")
        return self


class ApplicationOut(BaseModel):
    id: int
    public_id: UUID
    job_id: int
    job_public_id: UUID
    job_title: str
    status: ApplicationStatus
    created_at: datetime
    updated_at: datetime


class ApplicationStatusOut(BaseModel):
    job_id: int
    job_public_id: UUID
    job_title: str
    status: ApplicationStatus
    updated_at: datetime
