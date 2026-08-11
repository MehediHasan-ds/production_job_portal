import json

import redis.asyncio as aioredis

from config import Settings


async def enqueue_email(
    redis: aioredis.Redis,
    settings: Settings,
    to_email: str,
    subject: str,
    body: str,
) -> bool:
    
    
    
    depth = await redis.llen(settings.email_queue_name)
    if depth >= settings.email_queue_max_depth:
        await redis.incr(settings.email_dropped_counter_name)
        return False
    payload = json.dumps({"to": to_email, "subject": subject, "body": body})
    await redis.lpush(settings.email_queue_name, payload)
    return True


async def enqueue_application_confirmation(
    redis: aioredis.Redis,
    settings: Settings,
    to_email: str,
    candidate_name: str,
    job_title: str,
) -> None:
    subject = f"Application received: {job_title}"
    body = (
        f"Hi {candidate_name},\n\n"
        f"We received your application for {job_title}. "
        "The recruiter will review it shortly.\n\nBest regards,\nHiring Team"
    )
    await enqueue_email(redis, settings, to_email, subject, body)


async def enqueue_status_update(
    redis: aioredis.Redis,
    settings: Settings,
    to_email: str,
    candidate_name: str,
    job_title: str,
    new_status: str,
    notes: str | None = None,
) -> None:
    subject = f"Application update: {job_title}"
    body = (
        f"Hi {candidate_name},\n\n"
        f"Your application for {job_title} is now {new_status}."
    )
    if notes:
        body += f"\n\nRecruiter notes:\n{notes}"
    body += "\n\nBest regards,\nHiring Team"
    await enqueue_email(redis, settings, to_email, subject, body)
