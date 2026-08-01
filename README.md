# Candidate Screening Platform

A lightweight, high-throughput candidate screening platform that manages core recruitment workflows for up to **20,000 active users**, handling traffic peaks up to **300 RPS** under low-latency, I/O-optimized hardware constraints.

## Core Feature Scope

### Recruiter Portal
- **Secure Login:** Recruiters sign in with a session cookie; management features are never public.
- **Job Lifecycle Management:** Create, view, edit, and close job postings.
- **Application Review:** Review candidate profiles, resumes, and submissions.
- **Status Tracking:** Update application statuses across the hiring pipeline.

### Candidate Experience
- **Job Discovery:** Browse and view all active, open positions.
- **Seamless Application:** Apply from an inline form beside the job description; registering creates an applicant account (password + confirm) so returning candidates can track progress.
- **Status Dashboard:** Track application progress by email lookup, or log in to the applicant account for the protected dashboard.
- **Automated Notifications:** Email confirmations on application submission and recruiter status updates.

## Performance & Capacity Targets

| Metric | Target Value | Strategy |
| --- | --- | --- |
| **Active Users** | 20,000 | Lightweight session state & lean payload sizes |
| **Peak Throughput** | 300 RPS | Asynchronous worker processing & I/O-bound pipeline |
| **Database Load** | 50–80 pooled conn. | PgBouncer connection pooling with short-lived transactions |
| **Cache & Queue** | 0.5–1.0 GB RAM | Redis-backed caching & async background mailer queues |

Worst-case capacity, admission budgets, and CPU/RAM math for bursts (e.g. 50K concurrent applies)
are specified in **[CAPACITY_DESIGN.md](CAPACITY_DESIGN.md)** — a design for a planned rework
that replaces the uniform shedder with per-feature admission doormen.

## Target Infrastructure & Deployment Architecture

- **Compute:** 6 CPU cores (12 threads) with 6–8 Asynchronous API workers.
- **Memory:** 8 GB RAM.
- **Storage:** High-speed NVMe SSD for fast database read/writes.
- **Database Layer:** PostgreSQL optimized with **PgBouncer** (50–80 connection pool).
- **Caching & Queue:** Redis (0.5–1 GB) for fast session handling and job/email queues.

## Development & Deployment Stack

- **Backend:** FastAPI
- **Frontend:** ReactJS (responsive; black/white/red/green/yellow/maroon/magenta palette)
- **Database:** PostgreSQL
- **Email Provider:** Gmail with app password
- **Package Manager:** UV
