import logging
from contextlib import asynccontextmanager

import redis.asyncio as aioredis
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text

from config import get_settings
from core.exceptions import register_exception_handlers
from core.logging import new_request_id, setup_logging
from db.base import create_engine, create_session_factory, init_models
from routers import auth, candidates, recruiters, review

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    engine = create_engine(settings)
    session_factory = create_session_factory(engine)
    await init_models(engine)
    redis = aioredis.from_url(
        settings.redis_url,
        decode_responses=True,
        socket_connect_timeout=settings.redis_socket_connect_timeout_seconds,
        socket_timeout=settings.redis_socket_timeout_seconds,
        health_check_interval=30,
    )

    app.state.engine = engine
    app.state.session_factory = session_factory
    app.state.redis = redis
    # per-worker in-flight counter for the load shedder middleware
    app.state.inflight = 0

    logger.info("starting application env=%s", settings.app_env)
    yield

    await redis.aclose()
    await engine.dispose()
    logger.info("stopping application")


def create_app() -> FastAPI:
    setup_logging()
    app = FastAPI(title="Candidate Screening Platform", lifespan=lifespan)
    register_exception_handlers(app)
    app.include_router(auth.router)
    app.include_router(candidates.router)
    app.include_router(recruiters.router)
    app.include_router(review.router)

    @app.middleware("http")
    async def overload_guard(request: Request, call_next):
        rid = new_request_id()
        settings = get_settings()
        # Shed work before it can queue on a DB/Redis connection. Never shed the
        # liveness/readiness probes so orchestrators can still see the worker.
        shed = request.url.path not in ("/health", "/ready")
        if shed:
            length = request.headers.get("content-length")
            if length and length.isdigit() and int(length) > settings.max_request_body_bytes:
                return JSONResponse(
                    status_code=413,
                    content={
                        "code": "payload_too_large",
                        "detail": "request body too large",
                    },
                    headers={"X-Request-ID": rid},
                )
            if app.state.inflight >= settings.max_inflight_requests:
                return JSONResponse(
                    status_code=503,
                    content={
                        "code": "overloaded",
                        "detail": "server is overloaded, retry later",
                    },
                    headers={
                        "Retry-After": str(settings.load_shed_retry_after_seconds),
                        "X-Request-ID": rid,
                    },
                )
            app.state.inflight += 1
        try:
            response = await call_next(request)
        finally:
            if shed:
                app.state.inflight -= 1
        response.headers["X-Request-ID"] = rid
        return response

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/ready")
    async def ready(request: Request) -> JSONResponse:
        try:
            async with request.app.state.session_factory() as session:
                await session.execute(text("SELECT 1"))
            await request.app.state.redis.ping()
        except Exception:
            logger.warning("readiness check failed", exc_info=True)
            return JSONResponse(
                status_code=503, content={"status": "not ready"}
            )
        return {"status": "ready"}

    return app


app = create_app()
