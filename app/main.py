import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import new_request_id, setup_logging

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    logger.info("starting application env=%s", settings.app_env)
    yield
    logger.info("stopping application")


def create_app() -> FastAPI:
    setup_logging()
    app = FastAPI(title="Candidate Screening Platform", lifespan=lifespan)
    register_exception_handlers(app)

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        new_request_id()
        return await call_next(request)

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
