from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    app_host: str = "0.0.0.0"
    app_port: int = 8000

    database_url: str = Field(
        default="postgresql+asyncpg://postgres:root@localhost:5432/jobportal"
    )
    # Per-worker pool sized to in-flight work; PgBouncer bounds the real 50-80 conns
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_connect_timeout_seconds: int = 5
    db_pool_acquire_timeout_seconds: int = 5

    redis_url: str = "redis://localhost:6379/0"
    redis_socket_connect_timeout_seconds: int = 5
    redis_socket_timeout_seconds: int = 5
    jobs_cache_ttl_seconds: int = 60

    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    email_from: str = ""
    smtp_timeout_seconds: float = 30

    email_queue_name: str = "mailer:queue"
    email_processing_queue_name: str = "mailer:processing"
    email_queue_block_seconds: int = 5
    mailer_concurrency: int = 3
    mailer_max_inflight: int = 10
    mailer_send_attempts: int = 3
    mailer_max_deliveries: int = 5
    mailer_retry_backoff_seconds: float = 1.0
    mailer_pool_get_timeout_seconds: float = 5.0
    mailer_queue_log_seconds: int = 60

    session_cookie_name: str = "session"
    session_ttl_seconds: int = 43200
    password_hash_iterations: int = 600_000
    login_rate_limit_per_minute: int = 10
    apply_rate_limit_per_hour: int = 10

    # PBKDF2 hash pool per worker: candidate and recruiter login budgets.
    hash_pool_threads: int = 7
    hash_pool_candidate_budget: int = 5
    hash_pool_recruiter_budget: int = 2

    max_request_body_bytes: int = 1_000_000
    # how long the load shedder tells clients to wait before retrying
    load_shed_retry_after_seconds: int = 5
    # per-feature admission doormen (per worker): inside budget, queue slots,
    # and drain-matched queue TTL. Global budgets are split across 8 workers.
    admission_apply_inside: int = 400
    admission_apply_queue: int = 600
    admission_status_inside: int = 100
    admission_status_queue: int = 100
    admission_crud_inside: int = 5
    admission_crud_queue: int = 12
    admission_login_inside: int = 7
    admission_login_queue: int = 250
    admission_browse_inside: int = 112
    admission_browse_queue: int = 0
    # apply/status/CRUD drain fast (~3s); login is hash-bound (~56/s) so its
    # queue waits longer before the tail times out
    admission_queue_ttl_seconds: int = 3
    admission_login_queue_ttl_seconds: int = 40
    # how often the background dependency monitor re-checks DB/Redis health
    dependency_health_interval_seconds: float = 5.0
    # above this many queued emails the producer stops enqueuing (drops counted)
    email_queue_max_depth: int = 60000
    email_dropped_counter_name: str = "mailer:dropped"

    # deferred registration hashing queue consumed by a per-worker background loop
    registration_queue_name: str = "registration:queue"
    registration_queue_max_depth: int = 60000
    registration_dropped_counter_name: str = "registration:dropped"
    registration_queue_block_seconds: int = 5
    registration_max_attempts: int = 5


@lru_cache
def get_settings() -> Settings:
    return Settings()
