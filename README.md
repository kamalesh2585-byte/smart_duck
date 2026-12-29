# Dockline — Smart Warehouse Slot Booking & Dock Management

An end-to-end operations platform for booking warehouse time slots, allocating docks, managing live driver queues, and checking trucks in with QR passes. Built with React/TypeScript/Vite on the front end and FastAPI/SQLAlchemy/PostgreSQL on the back end.

## Features

- **Atomic slot booking** — `SELECT ... FOR UPDATE` locks on the truck and time slot prevent overbooking and overlapping truck reservations under concurrent requests.
- **Scored dock allocation** — compatible docks are ranked by truck type, operation type, maintenance state, and current occupancy; assignments release the previous dock atomically.
- **Live queues over WebSockets** — authenticated `/ws` hub broadcasts state changes (`booking:updated`, `queue:updated`, `dock:updated`, `qr:verified`) and targeted `notification` events. The client reconnects with backoff and refetches affected views.
- **QR check-in passes** — per-booking opaque tokens (`SWQ-...`), QR PNG generation, camera/manual scanning, verification records, replay prevention, booking-date enforcement (warehouse timezone), and automatic token invalidation on cancellation.
- **Dynamic wait-time estimation** — queue position, priority, service duration, and dock availability feed live ETA calculations.
- **Role-based dashboards** — dedicated views for `driver`, `staff`, and `admin`, with DB-persisted notifications, audit logs, analytics, and PDF export.
- **Timezone-correct scheduling** — all instants are stored UTC-aware; `slot_date`, `start_time`, and `end_time` are interpreted in the warehouse's IANA timezone, including overnight slot windows.

## Architecture

| Layer | Stack | Location |
| --- | --- | --- |
| Web app | React 18, TypeScript (strict), Vite 6, Tailwind CSS, React Router 6, Recharts, Lucide, jsQR | `frontend/` |
| API | FastAPI, SQLAlchemy 2.0, Pydantic v2, WebSockets, Argon2 + JWT, Alembic | `backend/` |
| Database | PostgreSQL 16 (16 normalized tables) | `db` service / external Postgres |

### Core data model (16 tables)

`users`, `driver_profiles`, `staff_profiles`, `warehouses`, `slot_configurations`, `time_slots`, `trucks`, `bookings`, `docks`, `dock_assignments`, `dock_maintenances`, `queue_entries`, `operations`, `qr_verification_records`, `notifications`, `audit_logs`.

### Business flow

1. Drivers select a warehouse, date, available slot, truck, cargo details, and operation type.
2. Booking creation locks the truck and slot in a fixed order (`Truck` → `TimeSlot`), enforces capacity and truck conflict rules, generates the QR token, and creates a queue entry.
3. Events are staged on the DB session and flushed by `get_db` **after commit**, so WebSocket broadcasts never announce uncommitted state.
4. Staff assign docks, scan QR passes to check trucks in, start/complete operations, and manage queue priority.
5. Analytics, audit logging, and notifications are derived from persisted records.

## Quick start with Docker Compose

```bash
docker compose up --build
```

- Web UI: <http://localhost:8080>
- API docs (Swagger): <http://localhost:8000/docs>
- Health check: <http://localhost:8000/health>

The `api` container runs `alembic upgrade head` and `python -m app.seed` before starting Uvicorn. Override `POSTGRES_PASSWORD` and `JWT_SECRET_KEY` for anything beyond local development.

## Local development

### Backend

```bash
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt
cp ../.env.example ../.env   # set DATABASE_URL and JWT_SECRET_KEY
.venv/bin/alembic upgrade head
.venv/bin/python -m app.seed
.venv/bin/uvicorn app.main:app --reload --port 8000
```

`backend/app/core/config.py` reads `../.env` then `.env`; environment variables take precedence. A local PostgreSQL instance is required unless `DATABASE_URL` points elsewhere.

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

Vite serves on <http://localhost:5173> and proxies `/api` and `/ws` to `http://localhost:8000`.

### Demo credentials

Seeded by `python -m app.seed` (idempotent, development only). Password for all accounts: **`DemoPass123!`**

| Role | Email | UI home |
| --- | --- | --- |
| Admin | `admin@warehouse.demo` | `/admin` — overview, analytics, PDF export, users, docks/slots, queue, QR verification, audit log, settings |
| Staff | `staff1@warehouse.demo` | `/staff` — operations console, live queue, dock board, QR check-in |
| Driver | `driver1@warehouse.demo` | `/driver` — overview, my bookings, book a slot, live queue, QR pass |

Additional demo drivers `driver2@warehouse.demo` … `driver6@warehouse.demo` and staff `staff2@warehouse.demo`, `staff3@warehouse.demo` are also seeded. Demo data includes warehouse `NGD-01` (Northgate Distribution Center), 5 docks, 12 trucks, 10 drivers/staff/admin users, and active bookings, queue entries, operations, and notifications.

## Testing & quality checks

### Backend

```bash
cd backend
.venv/bin/ruff check .
.venv/bin/mypy app
.venv/bin/pytest -q
```

`tests/test_scenarios.py` covers the 10 critical business scenarios:

1. Concurrent booking of the last slot — exactly one succeeds.
2. Same truck double-booking in overlapping time windows is rejected.
3. Dock assignment respects compatibility, maintenance, and occupancy.
4. Priority and FIFO ordering of the live queue.
5. QR verification, booking-date enforcement, and replay prevention.
6. Cancellation releases capacity, queue position, and QR token.
7. Dynamic wait-time estimation reflects queue/dock state.
8. Role-based access control across driver, staff, and admin routes.
9. Role dashboards, analytics report, and PDF export.
10. Timezone-consistent scheduling, including overnight slot bounds.

Additional tests cover database constraints, audit logging, and durability of lazily generated slot availability. **Tests truncate all tables**, so reseed with `.venv/bin/python -m app.seed` afterwards. Do not run two pytest processes concurrently against the same database.

### Frontend

```bash
cd frontend
npm run typecheck
npm run lint
npm test                # Vitest + React Testing Library
npm run build
npm run test:e2e        # Playwright (starts API + Vite dev server automatically)
```

Vitest covers authentication/RBAC routing, atomic booking submission, live WebSocket refetch and reconnection, QR scanner camera fallback, and valid/duplicate QR verification. Playwright covers admin dashboards, the driver booking → QR pass → cancellation flow, and staff queue/dock/QR flows. If browsers are missing, run `npx playwright install chromium` first. `E2E_BASE_URL` can point Playwright at an already-running deployment.

### Configuration

See `.env.example` for all variables (`DATABASE_URL`, `JWT_SECRET_KEY`, token lifetimes, `CORS_ORIGINS`, rate limiting, and optional `VITE_API_BASE_URL` / `VITE_WS_BASE_URL`). The web app defaults to same-origin `/api` and `/ws`, which works behind the included Nginx reverse proxy.

Gate passes are valid only on the booked `slot_date` in the warehouse timezone (midnight inclusive to next midnight exclusive). Downloading a pass on a different day does not change its valid date. Direct staff check-in enforces the same rule.

### Performance

For production, use `docker compose up --build` to serve the compiled frontend through Nginx. Vite and Uvicorn reload mode are development tools. Hashed frontend assets are cached for one year, while the HTML entry point is revalidated so deployments load the current version.

The frontend shares concurrent GET requests and reuses responses for five seconds, scoped to the signed-in user. Successful mutations, manual refreshes, and batched live events invalidate cached reads. Requests time out after 20 seconds. Menu links preload their page on hover/focus; charts and camera decoding load separately. QR scanning is capped at eight decode attempts per second with a 640-pixel maximum frame dimension.

Run `npm run build` then `npm run test:ui` in `frontend/` for desktop/mobile browser checks with mocked API responses, without modifying the database. If using installed Chrome instead of Playwright Chromium, set `PLAYWRIGHT_CHANNEL=chrome`. Run `.venv/Scripts/python.exe -m unittest discover -s unit_tests -v` from `backend/` for isolated PDF, gate-pass, and queue query-count regression checks.
