import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

import redis.asyncio as aioredis
from fastapi import FastAPI, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from config import Settings, get_settings
from core.admission import Doorman
from core.exceptions import register_exception_handlers
from core.hashpool import HashScheduler
from core.logging import new_request_id, setup_logging
from db.base import create_engine, create_session_factory, init_models
from routers import auth, candidates, recruiters, review
from services.registration import run_registration_worker

logger = logging.getLogger(__name__)

DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"
INDEX_HTML = DIST_DIR / "index.html"


def is_api_request(path: str, method: str) -> bool:
    
    
    
    if path.startswith(("/auth", "/applications", "/recruiters")):
        return True
    if method == "GET" and (path == "/jobs" or path.startswith("/jobs/")):
        return True
    if method == "POST" and path.startswith("/jobs/") and path.endswith("/apply"):
        return True
    return False


def _log_task_failure(task: asyncio.Task) -> None:
    if task.cancelled():
        return
    exc = task.exception()
    if exc is not None:
        logger.error("background worker crashed", exc_info=exc)


async def dependency_monitor(app: FastAPI, settings: Settings) -> None:
    
    
    last_db: bool | None = None
    last_redis: bool | None = None
    while True:
        await asyncio.sleep(settings.dependency_health_interval_seconds)
        db_ok = True
        try:
            async with app.state.session_factory() as session:
                await session.execute(text("SELECT 1"))
        except Exception:
            db_ok = False
        if db_ok != last_db:
            logger.warning("database health changed to %s", db_ok)
            last_db = db_ok
        app.state.db_healthy = db_ok
        redis_ok = True
        try:
            await app.state.redis.ping()
        except Exception:
            redis_ok = False
        if redis_ok != last_redis:
            logger.warning("redis health changed to %s", redis_ok)
            last_redis = redis_ok
        app.state.redis_healthy = redis_ok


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
    
    app.state.hash_scheduler = HashScheduler(
        total_slots=settings.hash_pool_threads,
        candidate_budget=settings.hash_pool_candidate_budget,
        recruiter_budget=settings.hash_pool_recruiter_budget,
    )
    
    app.state.doormen = {
        "apply": Doorman(
            settings.admission_apply_inside,
            settings.admission_apply_queue,
            settings.admission_queue_ttl_seconds,
        ),
        "status": Doorman(
            settings.admission_status_inside,
            settings.admission_status_queue,
            settings.admission_queue_ttl_seconds,
        ),
        "crud": Doorman(
            settings.admission_crud_inside,
            settings.admission_crud_queue,
            settings.admission_queue_ttl_seconds,
        ),
        "login": Doorman(
            settings.admission_login_inside,
            settings.admission_login_queue,
            settings.admission_login_queue_ttl_seconds,
        ),
        "browse": Doorman(
            settings.admission_browse_inside,
            settings.admission_browse_queue,
            0,
        ),
    }
    
    app.state.db_healthy = True
    app.state.redis_healthy = True

    logger.info("starting application env=%s", settings.app_env)
    monitor_task = asyncio.create_task(dependency_monitor(app, settings))
    monitor_task.add_done_callback(_log_task_failure)
    registration_task = asyncio.create_task(
        run_registration_worker(
            redis, app.state.hash_scheduler, settings, session_factory
        )
    )
    registration_task.add_done_callback(_log_task_failure)
    try:
        yield
    finally:
        monitor_task.cancel()
        registration_task.cancel()
        await asyncio.gather(monitor_task, registration_task, return_exceptions=True)
        await app.state.hash_scheduler.shutdown()
        await redis.aclose()
        await engine.dispose()
        logger.info("stopping application")


def feature_for(path: str, method: str) -> str:
    if method == "GET" and (path == "/jobs" or path.startswith("/jobs/")):
        return "browse"
    if method == "POST" and path.startswith("/jobs/") and path.endswith("/apply"):
        return "apply"
    if path.startswith("/applications"):
        return "status"
    if path in ("/auth/login", "/auth/candidate/login"):
        return "login"
    return "crud"


def create_app() -> FastAPI:
    setup_logging()
    app = FastAPI(title="Candidate Screening Platform", lifespan=lifespan)
    register_exception_handlers(app)
    app.include_router(auth.router)
    app.include_router(candidates.router)
    app.include_router(recruiters.router)
    app.include_router(review.router)

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        if get_settings().app_env == "production":
            response.headers.setdefault("X-Content-Type-Options", "nosniff")
            response.headers.setdefault("Referrer-Policy", "no-referrer")
            response.headers.setdefault(
                "Content-Security-Policy",
                "default-src 'self'; script-src 'self'; style-src 'self'; "
                "img-src 'self' data:; connect-src 'self'; font-src 'self'; "
                "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; "
                "form-action 'self'",
            )
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000"
            )
        return response

    @app.middleware("http")
    async def strip_api_prefix(request: Request, call_next):
        
        
        
        
        path = request.scope.get("path", "")
        if path == "/api":
            request.scope["path"] = "/"
            request.scope["api_request"] = True
        elif path.startswith("/api/"):
            request.scope["path"] = "/" + path[len("/api/"):]
            request.scope["api_request"] = True
        return await call_next(request)

    @app.middleware("http")
    async def admission_guard(request: Request, call_next):
        rid = new_request_id()
        settings = get_settings()
        
        
        
        
        path = request.url.path
        shed = request.scope.get("api_request", False) or is_api_request(path, request.method)
        if path in ("/health", "/ready"):
            shed = False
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
            if not app.state.db_healthy:
                
                
                return JSONResponse(
                    status_code=503,
                    content={
                        "code": "dependency_unavailable",
                        "detail": "database unavailable, retry later",
                    },
                    headers={
                        "Retry-After": str(settings.load_shed_retry_after_seconds),
                        "X-Request-ID": rid,
                    },
                )
            doorman = app.state.doormen[feature_for(path, request.method)]
            if not await doorman.admit():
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
        try:
            response = await call_next(request)
        finally:
            if shed:
                doorman.release()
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

    if INDEX_HTML.exists():
        
        
        app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="static")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa(request: Request, full_path: str) -> Response:
            
            
            if request.scope.get("api_request"):
                return JSONResponse(status_code=404, content={"detail": "not found"})
            return FileResponse(INDEX_HTML)

    return app


app = create_app()
