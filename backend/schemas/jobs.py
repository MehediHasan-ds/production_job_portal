from datetime import datetime

from pydantic import BaseModel, ConfigDict


class JobPublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    location: str | None
    salary_range: str | None
    created_at: datetime


class JobListPublicOut(BaseModel):
    items: list[JobPublicOut]
    next_cursor: str | None
