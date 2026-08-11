from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class JobSectionOut(BaseModel):
    key: str
    label: str
    content: str


class JobPublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_id: UUID
    title: str
    description: str
    location: str | None
    salary_range: str | None
    public_sections: list[JobSectionOut] = []
    created_at: datetime


class JobListPublicOut(BaseModel):
    items: list[JobPublicOut]
    next_cursor: str | None
