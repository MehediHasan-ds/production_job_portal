# Candidate Screening Platform

[![Demo video](https://img.shields.io/badge/Watch-Demo%20Video-maroon)](https://drive.google.com/file/d/17tiMv6aQLeiyjxDNC2snEHTWAvVnLYtR/view?usp=sharing)

A lightweight, high-throughput candidate screening platform that manages core recruitment workflows for up to **20,000 active users**, handling traffic peaks up to **300 RPS** under low-latency, I/O-optimized hardware constraints.

## Core Feature Scope

### Recruiter Portal
- **Secure Login:** Recruiters sign in with a session cookie; management features are never public.
- **Job Lifecycle Management:** Create, view, edit, and close job postings, with a structured JD section editor (mandatory first, optional follow, sections can be hidden confidentially).
- **Application Review:** Review candidate profiles, resumes, and submissions on a cross-job review board with status/date/job filters and keyset pagination.
- **Status Tracking:** Update application statuses across the hiring pipeline; applicants get email confirmation on every change.

### Candidate Experience
- **Job Discovery:** Browse and view all active, open positions.
- **Seamless Application:** Apply from an inline form beside the job description (full name, email, phone, location, resume URL, cover letter, LinkedIn, optional portfolio).
- **Applicant Account:** Registering during apply (password + confirm) creates an applicant account; registration hashing is deferred off the apply response path and yields to login traffic on the shared hash pool.
- **Status Dashboard:** Track application progress by email lookup, or log in to the applicant account for the protected dashboard.
- **Automated Notifications:** Instant email confirmations on application submission and recruiter status updates.

### Design System
- Responsive, clean layout that adapts to all screen sizes.


## Performance & Capacity Targets

| Metric | Target Value | Strategy |
| --- | --- | --- |
| **Active Users** | 20,000 | Lightweight session state & lean payload sizes |
| **Peak Throughput** | 300 RPS | Asynchronous worker processing & I/O-bound pipeline |
| **Database Load** | 50–80 pooled conn. | PgBouncer connection pooling with short-lived transactions |
| **Cache & Queue** | 0.5–1.0 GB RAM | Redis-backed caching & async background mailer queues |

Worst-case capacity, admission budgets, and CPU/RAM math for bursts (e.g. 50K concurrent applies) are included below in **[Capacity & Admission Design](#capacity--admission-design-worst-case-budget)**.

## Target Infrastructure & Deployment Architecture

- **Compute:** 6 CPU cores (12 threads) with 6–8 Asynchronous API workers.
- **Memory:** 8 GB RAM.
- **Storage:** High-speed NVMe SSD for fast database read/writes.
- **Database Layer:** PostgreSQL optimized with **PgBouncer** (50–80 connection pool).
- **Caching & Queue:** Redis (0.5–1 GB) for fast session handling and job/email queues.

## Development & Deployment Stack

- **Backend:** FastAPI
- **Frontend:** ReactJS (responsive; strict black/white/red/green/yellow/maroon palette)
- **Database:** PostgreSQL
- **Email Provider:** Gmail with app password
- **Package Manager:** UV

## Running the App

### Prerequisites

- PostgreSQL and Redis reachable from the settings in `backend/.env`.
- Backend dependencies installed into `backend/.venv` (Python 3.12, managed with `uv`).
- Frontend dependencies installed into `frontend/node_modules` (`npm install`).

### Environment Setup (`backend/.env`)

The backend reads its configuration from `backend/.env` (pydantic-settings). The file is
git-ignored and must be created on each machine — never commit real credentials.

1. Create the file:

   ```
   cd backend
   notepad .env
   ```

2. Fill in the required values (everything else has a safe default in `backend/config.py`):

   | Variable | Required | Example | Purpose |
   | --- | --- | --- | --- |
   | `DATABASE_URL` | Yes | `postgresql+asyncpg://postgres:password@localhost:5432/jobportal` | PostgreSQL DSN (`user:password@host:port/database`) |
   | `REDIS_URL` | Yes | `redis://localhost:6379/0` | Redis DSN |
   | `SMTP_USER` | For email | `meh324@gmail.com` | Gmail address that sends mail |
   | `SMTP_PASSWORD` | For email | 16-character app password | Gmail **app password** (below) |
   | `EMAIL_FROM` | For email | `mehehasa324@gmail.com` | From-address on outgoing mail |
   | `APP_ENV` | No | `development` | `production` turns on security headers + SPA serving |

3. Gmail app password (needed for SMTP):

   - Enable **2-Step Verification** on the Google account.
   - Google Account → Security → 2-Step Verification → **App passwords** → create one for "Mail".
   - Paste the 16-character code into `SMTP_PASSWORD`. It is **not** your login password.

4. A complete starting file:

   ```
   APP_ENV=development
   APP_HOST=0.0.0.0
   APP_PORT=8000

   DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/jobportal
   REDIS_URL=redis://localhost:6379/0

   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-address@gmail.com
   SMTP_PASSWORD=your-16-char-app-password
   EMAIL_FROM=your-address@gmail.com
   ```

   Any setting in `backend/config.py` (hash cost, admission budgets, queue caps, pool sizes)
   can be overridden here under its `UPPER_SNAKE` name.

5. Create the admin recruiter (reads the same file):

   ```
   cd backend
   .venv\Scripts\python scripts\create_recruiter.py --email recruiter@example.com --password "yourpass" --full-name "Your Name"
   ```

### Development (two processes)

1. Start the backend API:

   ```
   cd backend
   .venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```

2. In a second terminal, start the Vite dev server:

   ```
   cd frontend
   npm run dev -- --port 5173
   ```

   Open `http://localhost:5173`. The browser only ever calls `/api/*` on the Vite
   origin; Vite proxies those to `http://localhost:8000` (override with the
   `VITE_API_PROXY_TARGET` env var). Recruiter and candidate session cookies are
   `httpOnly` and stay on the backend origin, so `sameSite=lax` works without CORS.

### Production (single process)

1. Build the SPA:

   ```
   cd frontend
   npm run build
   ```

2. Run only the backend; the FastAPI app also serves `frontend/dist` (SPA
   fallback for client routes) and its security headers (CSP, nosniff,
   referrer-policy, HSTS) turn on automatically when `APP_ENV=production`:

   ```
   cd backend
   .venv\Scripts\python -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```

   Open `http://localhost:8000`. The production bundle calls `/api/*`
   same-origin, so the API prefix is stripped by the backend and no CORS is
   involved. Override the API origin with `VITE_API_BASE_URL` at build time if
   the SPA and API are ever deployed on different origins.

### Notes

- Applying creates an applicant account in the background; applications are
  rate-limited per email and IP (10/hour by default).
- Load shedding is per-feature (apply/status/crud/login/browse) and returns
  503 with `Retry-After` when a doorman's budget is exhausted.
- `/health` and `/ready` are never shed so orchestrators can always probe the
  worker.

---

# Capacity & Admission Design (worst-case budget)

**Status: implemented.** The design's admission model is fully in code: per-feature
admission doormen (`core/admission.py`, `main.py`), candidate login with its PBKDF2 hash
pool, async registration hashing (`registration:queue` + per-worker worker), and the
`email_queue_max_depth` 60,000 cap. Verify any change against `CONCURRENCY_CHECKS.md`.

**Fixed infrastructure (non-negotiable):** 8 cores · 8 GB RAM · 600k PBKDF2 (≈100 ms/hash) ·
80 DB connections (PgBouncer) · 8 web workers · single Redis · single SMTP provider.

**Fixed constants used in every calculation:**

| Constant | Value | Derivation |
| --- | --- | --- |
| Hash cost | 100 ms | 600k PBKDF2 iterations, measured on this hardware class |
| Hash throughput | 10 hashes/s/core | `1 / 0.1 s` |
| DB drain rate (apply) | ~5,333/s | `80 conns ÷ 0.015 s` |
| Apply txn | 15 ms | short upsert + insert |
| Status txn | 5 ms | keyed read |
| Pool timeout | 5 s | asyncpg acquire timeout |
| Email drain | ~250/s | SMTP provider limit (mid of 200–300) |
| Realistic request memory | ~100 KB | coroutine + buffers + small JSON body |

## 1. The doorman model (per feature)

Every feature gets the same mechanism with different settings:

- **Inside (concurrent cap)** — requests actually processing right now.
- **Queue (waiting list)** — bounded FIFO backlog; entry has a TTL.
- **TTL** — how long a waiter may stay on the list before being shed.
- **Overflow** — when `inside + queue` is full, the request gets an instant
  `503` + `Retry-After: 5` (idempotent retry → succeeds later).

**Rule that sets every TTL:** TTL must be ≥ `queue size ÷ drain rate` so the tail of the
queue is served, not timed out. Apply drains at ~5,333/s (TTL can be 3 s); login drains at
~56/s (TTL must be ~40 s).

### Math behind the numbers

**Total admission budget (~5,000 concurrent):**
- DB wall: `80 ÷ 0.015 = 5,333/s` → max in-flight before the 5 s timeout =
  `5,333 × 5 ≈ 26,665`.
- Memory wall: `4.5 GB app ÷ 0.0001 GB/request ≈ 45,000` realistic; at 1 MB bodies ≈ 5,000.
- Safe total = `min(26,665 DB, ~5,000 practical memory) ≈ 5,000`. A design choice, kept ~6×
  below the DB wall and ~10× below the realistic memory wall.

**Feature split (priority-weighted, totals to 5,000):**
- Apply 3,200 (64%) — check `3,200 × 0.015 ÷ 80 = 0.6 s` queue wait < 5 s. ✓
- Login 56 = hash throughput `8 × 0.7 × 10 = 56`; candidate budget 40, recruiter 20 (both
  caps share the one 56-slot pool; contention resolves by priority).
- Status 800 (16%) · CRUD 40 · Browse 900 = remainder `5,000 − 3,200 − 800 − 40 − 56 = 904`.

**Queue sizes are drain-matched and capped:**
- Apply: TTL 3 s × 5,333/s = 16,000 potential, capped at 4,800; drains `4,800 ÷ 5,333 = 0.9 s`. ✓
- Login: TTL 40 s × 56/s = 2,240, set to 2,000; drains `2,000 ÷ 56 = 36 s ≤ 40 s`. ✓
- Status/CRUD: drain in <1 s, well under 3 s TTL. ✓

**Overflow thresholds = inside + queue.**

### The doorman table

| Feature | Inside | Queue | TTL | Overflow at | Overflow action |
| --- | --- | --- | --- | --- | --- |
| P0 Apply/submit | 3,200 | 4,800 | 3 s | 8,000 | `503` + Retry-After: 5 |
| P1 Status dashboard | 800 | 800 | 3 s | 1,600 | `503` + Retry-After: 5 |
| P2 Recruiter CRUD | 40 | 100 | 3 s | 140 | `503` + Retry-After: 5 |
| P3 Login (hash pool) | 56 (cand 40 / recr 20) | 2,000 | 40 s | 2,056 | `503` + Retry-After: 5 |
| P4 Browse/board reads | 900 | 0 | — | 900 | stale-cache or `503` |
| Email (background) | 10–20 SMTP sends | 60,000 | none | 60,000 | drop + count (`mailer:dropped`) |

## 2. Worst-case burst: 50K apply + 5K login + 5K status

### Math

- **Apply:** DB work `50,000 × 0.015 = 750 conn-sec ÷ 80 = 9.4 s`; admission staggers it
  into retry waves → wall time ~30–60 s. Concurrent 3,200; waiting 4,800; retried
  `50,000 − 3,200 − 4,800 = 42,000`.
- **Login:** CPU `5,000 × 0.1 = 500 core-sec`; at 56/s → `5,000 ÷ 56 = 89 s` ≈ 90–150 s with
  waves. Retried `5,000 − 56 − 2,000 = 2,944`.
- **Status:** `5,000 × 0.005 = 25 conn-sec ÷ 80 = 0.3 s`. Retried `5,000 − 800 − 800 = 3,400`.
- **Email:** 50K enqueued (one per successful apply) → drain `50,000 ÷ 250 = 200 s ≈ 3 min`.
- **Browse:** cache ~10K/s → 50K reads in ~5 s, degraded to stale.

### The burst table

| Feature | Burst | Served concurrently | Waiting | Retried | Fully drained |
| --- | --- | --- | --- | --- | --- |
| Apply | 50,000 | 3,200 | 4,800 | 42,000 | ~60 s |
| Login | 5,000 | 56 | 2,000 | 2,944 | ~90–150 s |
| Status | 5,000 | 800 | 800 | 3,400 | ~10 s |
| CRUD | ~50 | 40 | 100 | 0 | instant |
| Browse | 50,000 | 900 | 0 | stale/degraded | ~5 s (cache) |
| Email | 50,000 | 10–20 sending | 50,000 queued | 0 (sent late) | ~3 min |

Totals: ~5,000 concurrent in flight, ~8,700 waiting, the rest retried. **Everything
eventually succeeds** (idempotent retries) — nothing is lost except emails beyond the 60K cap.

**Concurrent vs total is the key distinction.** Nothing is concurrent at 50K; the numbers
above are per-instant in flight. The cumulative totals flow through the recycling slots
(each apply slot turns over ~65/s) and feed the queues/email backlog.

## 3. CPU usage

### Math

- Hash capacity: `0.7 × 8 cores × 10 hashes/s = 56/s` (70% of CPU reserved for hashing).
- Peak burst CPU bill:
  - Logins: `5,000 × 0.1 = 500` core-sec
  - Registrations: `45,000 × 0.1 = 4,500` core-sec
  - Applies + status + routing: `50,000 × 0.001 + ~50 ≈ 100` core-sec
  - Total ≈ 5,100 core-sec ÷ 8 cores = **~10.6 minutes at 100%** (hash-dominated).

### The CPU table

| Consumer | Cores | Notes |
| --- | --- | --- |
| Hashing (login + registration) | 5.6 (70%) | = ~56 hashes/s; **login priority first, registration fills leftover** |
| Web work (applies, status, CRUD, browse, routing) | 2.4 (30%) | applies are mostly DB-wait, cheap on CPU |
| Peak duration | 8/8 = 100% | ~10.6 min, almost all background registration hashing |

**Priority on the hash pool (corrected):** login (candidate > recruiter) beats background
registration — the person staring at a login spinner waits seconds, the "account activating"
promise can wait minutes. Applies are unaffected either way (registration is deferred off the
apply path).

## 4. RAM usage

### Math

`1.5 (Postgres) + 1.0 (Redis: cache + 60K × ~2 KB emails + sessions) + 1.0 (OS) + 500 MB
(5,000 in-flight × 100 KB) + 45 MB (8,700 waiters × ~5 KB) + 100 MB (56 hash threads) +
1.2 GB (8 workers base) = ~5.4 GB` → **~2.6 GB free**.

### The RAM table

| Bucket | Usage |
| --- | --- |
| Postgres | ~1.5 GB |
| Redis (cache + email queue + sessions + counters) | ~1.0 GB |
| OS / overhead | ~1.0 GB |
| In-flight (~5,000 × 100 KB) | ~500 MB |
| HTTP queues (~8,700 waiters) | ~45 MB |
| Hash threads (~56) | ~100 MB |
| App base (8 workers) | ~1.2 GB |
| **Total** | **~5.4 GB used / ~2.6 GB free** |

**RAM is not the binding constraint.** The only risk is the pathological case of every
request at the 1 MB body cap (`5,000 × 1 MB = 5 GB`) — mitigated by the 413 body-limit and
realistic payloads.

**Hash workers: threads, not processes.** `hashlib.pbkdf2_hmac` releases the GIL during the
C computation, so a thread pool gives the same parallelism as a process pool for PBKDF2 at a
fraction of the memory (~100 MB vs ~1.5 GB for 56 processes). A process pool is only required
if the KDF holds the GIL (e.g. bcrypt) — it must not be adopted without re-checking this row.

## 5. The binding constraints (the only two real walls)

1. **Hash CPU** — gates login + registration to ~56/s combined. 5K login burst drains in
   ~90 s minimum; 50K registrations in ~15 min. No config changes this; it is core-seconds.
2. **Email backlog** — 60K queue cap; beyond it emails are dropped and counted. The candidate
   dashboard is the guaranteed status channel, which is what makes the cap acceptable.

Everything else (DB, Redis, browse, CRUD, status reads) has margin measured in seconds at the
worst case.

## 6. Design decisions and honest caveats

- **Lowering hash cost is ruled out** (security non-negotiable). Within a fixed box the only
  levers are: async registration (hash off the apply path), thread-pool hashing with login
  priority, bounded queues matched to drain rate, and shed-retry wave management.
- **50K "at the same instant" cannot be served on this box** — it is shed-and-retry waves
  over minutes. That is arithmetic (core-seconds), not a bug.
- **The numbers are estimates**, derived from assumed 15 ms applies and ~100 KB requests.
  The real values require a load test; until then these are the working budget.
- **Per-feature queues + TTL + priority are the implemented shedder replacement** — the
  `admission_guard` doormen in `main.py` (`core/admission.py`) admit per feature class.
