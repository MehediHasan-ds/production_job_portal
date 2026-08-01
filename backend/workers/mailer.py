import asyncio
import json
import logging
import random
import time
from email.message import EmailMessage

import redis.asyncio as aioredis
from aiosmtplib import SMTP
from redis.exceptions import TimeoutError as RedisTimeoutError

from config import Settings, get_settings

logger = logging.getLogger(__name__)


class MailerError(Exception):
    pass


def jittered_backoff(base: float, attempt: int) -> float:
    # Full jitter spreads reconnects so a recovering SMTP isn't slammed by
    # every worker retrying at the same instant.
    return random.uniform(0, base * attempt)


async def make_smtp_client(settings: Settings) -> SMTP:
    client = SMTP(
        hostname=settings.smtp_host,
        port=settings.smtp_port,
        timeout=settings.smtp_timeout_seconds,
    )
    await client.connect()
    await client.starttls()
    await client.login(settings.smtp_user, settings.smtp_password)
    return client


async def send_one(client: SMTP, settings: Settings, payload: dict) -> None:
    msg = EmailMessage()
    msg["Subject"] = payload["subject"]
    msg["From"] = settings.email_from
    msg["To"] = payload["to"]
    msg.set_content(payload["body"])
    await client.send_message(msg)


async def replace_client(
    pool: asyncio.Queue[SMTP], client: SMTP, settings: Settings
) -> SMTP | None:
    try:
        await client.quit()
    except Exception:
        pass
    for _ in range(settings.mailer_send_attempts):
        try:
            return await make_smtp_client(settings)
        except Exception:
            await asyncio.sleep(jittered_backoff(settings.mailer_retry_backoff_seconds, 1))
    return None


async def deliver(
    raw: str, pool: asyncio.Queue[SMTP], settings: Settings
) -> None:
    payload = json.loads(raw)
    if not (settings.smtp_user and settings.smtp_password and settings.email_from):
        logger.warning("skipping email to %s: smtp not configured", payload["to"])
        return
    for attempt in range(1, settings.mailer_send_attempts + 1):
        try:
            client = await asyncio.wait_for(
                pool.get(), settings.mailer_pool_get_timeout_seconds
            )
        except asyncio.TimeoutError:
            raise MailerError("smtp pool exhausted") from None
        try:
            await send_one(client, settings, payload)
            pool.put_nowait(client)
            return
        except Exception as exc:
            last = exc
            replacement = await replace_client(pool, client, settings)
            if replacement is None:
                raise MailerError("smtp unavailable") from last
            pool.put_nowait(replacement)
            if attempt < settings.mailer_send_attempts:
                await asyncio.sleep(
                    jittered_backoff(settings.mailer_retry_backoff_seconds, attempt)
                )
    raise MailerError(f"permanently failed for {payload['to']}") from last


async def recover(redis: aioredis.Redis, settings: Settings) -> None:
    leftover = await redis.lrange(settings.email_processing_queue_name, 0, -1)
    if not leftover:
        return
    logger.info("recovering %d email(s) from a previous run", len(leftover))
    for raw in leftover:
        await redis.lpush(settings.email_queue_name, raw)
    await redis.delete(settings.email_processing_queue_name)


async def dispatch(
    raw: str,
    pool: asyncio.Queue[SMTP],
    redis: aioredis.Redis,
    settings: Settings,
) -> None:
    payload = json.loads(raw)
    deliveries = payload.get("deliveries", 0) + 1
    try:
        await deliver(raw, pool, settings)
    except MailerError as exc:
        logger.error("email delivery failed: %s", exc)
        if deliveries <= settings.mailer_max_deliveries:
            await redis.lrem(settings.email_processing_queue_name, 0, raw)
            await redis.lpush(
                settings.email_queue_name,
                json.dumps({**payload, "deliveries": deliveries}),
            )
            return
        logger.error("dropping email to %s after max deliveries", payload["to"])
    except Exception:
        logger.error("unexpected email delivery error", exc_info=True)
    finally:
        await redis.lrem(settings.email_processing_queue_name, 0, raw)


async def run(settings: Settings) -> None:
    redis = aioredis.from_url(
        settings.redis_url,
        decode_responses=True,
        socket_connect_timeout=settings.redis_socket_connect_timeout_seconds,
        socket_timeout=settings.redis_socket_timeout_seconds,
    )
    pool: asyncio.Queue[SMTP] = asyncio.Queue(maxsize=settings.mailer_concurrency)

    if settings.smtp_user and settings.smtp_password and settings.email_from:
        for _ in range(settings.mailer_concurrency):
            pool.put_nowait(await make_smtp_client(settings))
    else:
        logger.warning("smtp not configured; draining queue without sending")

    await recover(redis, settings)

    tasks: set[asyncio.Task] = set()
    last_log = time.monotonic()

    try:
        while True:
            try:
                raw = await redis.blmove(
                    settings.email_queue_name,
                    settings.email_processing_queue_name,
                    timeout=settings.email_queue_block_seconds,
                    src="RIGHT",
                    dest="RIGHT",
                )
            except RedisTimeoutError:
                # Idle block hit the socket timeout; treat as an idle tick.
                # The client reconnects on read timeout, so the loop stays healthy.
                raw = None
            if raw is None:
                # Queue idle tick; report depth so a backlog is visible.
                now = time.monotonic()
                if now - last_log >= settings.mailer_queue_log_seconds:
                    queued = await redis.llen(settings.email_queue_name)
                    processing = await redis.llen(
                        settings.email_processing_queue_name
                    )
                    dropped = await redis.get(
                        settings.email_dropped_counter_name
                    )
                    logger.info(
                        "mailer queue depth queued=%d processing=%d in_flight=%d dropped=%s",
                        queued,
                        processing,
                        len(tasks),
                        dropped or 0,
                    )
                    last_log = now
                continue
            while len(tasks) >= settings.mailer_max_inflight:
                await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            task = asyncio.create_task(dispatch(raw, pool, redis, settings))
            tasks.add(task)
            task.add_done_callback(tasks.discard)
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        while not pool.empty():
            client = pool.get_nowait()
            try:
                await client.quit()
            except Exception:
                pass
        await redis.aclose()


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    logger.info("starting mailer worker")
    try:
        asyncio.run(run(get_settings()))
    except KeyboardInterrupt:
        logger.info("mailer worker stopped")


if __name__ == "__main__":
    main()
