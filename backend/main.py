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
from routers import auth, candidates, recruiters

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

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        rid = new_request_id()
        response = await call_next(request)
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
