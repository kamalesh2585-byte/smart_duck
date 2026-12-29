# Dockline — Smart Warehouse Management System

Project technology, packages, APIs and features

Prepared: 29 December 2026. Based on the current project source code and dependency manifests. Versions below are declared requirements, not a claim about the latest available releases. A complete change history was not used, so packages are described as currently used rather than newly added.

## 1. Project overview

Dockline is a web application for booking warehouse time slots, managing truck arrivals, assigning loading and unloading docks, and tracking warehouse operations. It connects drivers, warehouse staff and administrators through role-specific dashboards.

The main goal is to organize arrivals, prevent conflicting bookings, show queue progress and help staff manage dock usage. These are intended benefits; the project does not establish measured reductions in waiting time.

## 2. Languages and technology stack

| Layer | Languages | Main technologies | Purpose |
| --- | --- | --- | --- |
| Frontend | TypeScript, TSX, CSS; HTML entry page | React 18, Vite 6, Tailwind CSS 3 | Browser interface, forms, dashboards and navigation |
| Backend | Python | FastAPI, Uvicorn, Pydantic | Business rules, request validation and API services |
| Database | SQL, accessed through Python models | PostgreSQL; PostgreSQL 16 in Docker Compose | Persistent relational storage |
| Database access | Python | SQLAlchemy 2, Psycopg 3, Alembic | Queries, transactions, database connections and migrations |
| Communication | JSON over HTTP and WebSockets | REST-style API and live event connection | Browser/server requests and live updates |
| Deployment | Dockerfile, YAML and Nginx configuration | Docker Compose, Nginx | Run the web app, API and database together |

React and FastAPI are frameworks/libraries; TypeScript and Python are the programming languages. PostgreSQL is the database system. The frontend uses the browser Fetch API through a shared API client.

## 3. Frontend packages

| Package | Declared version | Use in the project |
| --- | --- | --- |
| react / react-dom | ^18.3.1 | Build and render reusable UI components |
| react-router-dom | ^6.28.0 | Page navigation and role-based routes |
| typescript | ^5.7.2 | Type checking for frontend code |
| vite | ^6.0.3 | Development server and production build |
| @vitejs/plugin-react | ^4.3.4 | React support in Vite |
| tailwindcss | ^3.4.16 | Utility classes for layout and styling |
| postcss / autoprefixer | ^8.4.49 / ^10.4.20 | CSS processing and vendor prefixes |
| lucide-react | ^0.468.0 | Interface icons |
| recharts | ^2.15.0 | Analytics charts |
| jsqr | ^1.4.0 | Decode QR codes from camera images |
| vitest / jsdom | ^3.2.7 / ^25.0.1 | Unit/component tests and browser-like test environment |
| @testing-library/react | ^16.1.0 | Test rendered React components |
| @testing-library/user-event | ^14.5.2 | Simulate user interactions in tests |
| @testing-library/jest-dom | ^6.6.3 | DOM assertions for tests |
| @playwright/test | ^1.49.0 | Browser and end-to-end tests |
| eslint / prettier | ^9.16.0 / ^3.4.2 | Code quality checks and formatting |

Supporting development packages include @types/node, @types/react, @types/react-dom, @eslint/js, globals, typescript-eslint, @typescript-eslint/parser, @typescript-eslint/eslint-plugin, eslint-plugin-react-hooks and eslint-plugin-react-refresh. The complete dependency list is in frontend/package.json.

## 4. Backend packages

| Package | Declared requirement | Use in the project |
| --- | --- | --- |
| fastapi | >=0.115,<1 | HTTP endpoints and generated API documentation |
| uvicorn[standard] | >=0.32,<1 | ASGI server for FastAPI and WebSockets |
| sqlalchemy | >=2.0.36,<3 | ORM models, SQL queries and transactions |
| psycopg[binary] | >=3.2,<4 | PostgreSQL driver |
| pydantic / pydantic[email] | >=2.10,<3 | Request/response models and email validation |
| pydantic-settings | >=2.7,<3 | Environment and configuration loading |
| alembic | >=1.14,<2 | Database schema migrations |
| argon2-cffi | >=23.1,<26 | Password hashing |
| pyjwt | >=2.10,<3 | Authentication tokens |
| qrcode[pil] | >=8,<9 | Generate QR code PNG images using Pillow support |
| python-multipart | >=0.0.20,<1 | Multipart/form-data parsing support |
| reportlab | >=4.2,<5 | Generate downloadable PDF reports |
| pytest | >=8.3,<10 | Backend tests |
| httpx | >=0.28,<1 | HTTP client/testing support |
| ruff | >=0.9,<1 | Python linting |
| mypy | >=1.14,<2 | Python static type checking |

The complete dependency list is in backend/requirements.txt. Python standard-library modules such as datetime, zoneinfo and unittest are also used; they do not need separate package installation.

## 5. Database design

The application uses 16 relational tables, organized around users, scheduling and warehouse operations.

| Tables | Data stored |
| --- | --- |
| users, driver_profiles, staff_profiles | Accounts, roles and role-specific information |
| warehouses, slot_configurations, time_slots | Warehouse settings, scheduling rules and available slots |
| trucks, bookings | Vehicles and their warehouse appointments |
| docks, dock_assignments, dock_maintenances | Docks, allocation records and maintenance periods |
| queue_entries, operations | Waiting queue and loading/unloading activity |
| qr_verification_records | QR verification outcome, verifier and scan time |
| notifications, audit_logs | User notifications and tracked actions |

A booking connects a driver, truck, warehouse and time slot. Dock assignments, queue entries and operations track its progress. Foreign keys, transactions and row locking support data consistency. The booking service locks the truck and time slot to help prevent overbooking and overlapping reservations.

Event timestamps use UTC-aware storage. Appointment dates and times are interpreted in the warehouse's configured IANA time zone. The affected demo warehouse now uses Asia/Kolkata for India.

## 6. APIs and communication

The backend exposes its own application API through FastAPI. Most application routes begin with /api. Responses generally use JSON; report export returns PDF, and QR responses include a PNG data URL.

| API area | Example endpoints | Purpose |
| --- | --- | --- |
| Authentication | POST /api/auth/register; POST /api/auth/login; POST /api/auth/refresh; GET /api/auth/me | Registration, login, token refresh and current account |
| Users | GET /api/users; PATCH /api/users/me; GET /api/users/audit-logs | Account administration, profile changes and auditing |
| Drivers and trucks | GET /api/drivers/me; GET /api/trucks; POST /api/trucks; PATCH /api/trucks/{truck_id} | Driver information and vehicle management |
| Warehouses | GET /api/warehouses; POST /api/warehouses; PATCH /api/warehouses/{warehouse_id} | Warehouse configuration |
| Slot settings | PATCH /api/warehouses/{warehouse_id}/slot-configuration; GET /api/slots/availability | Slot rules and availability |
| Bookings | GET/POST /api/bookings; GET /api/bookings/{booking_id}; POST /api/bookings/{booking_id}/cancel | Create, list, view and cancel appointments |
| Booking passes | GET /api/bookings/{booking_id}/qr | Retrieve a booking QR pass |
| QR verification | POST /api/qr/verify; GET /api/qr/verifications | Verify a token/reference and view scan history |
| Docks | GET/POST /api/docks; PATCH /api/docks/{dock_id} | Manage loading/unloading docks |
| Assignments and maintenance | GET/POST /api/docks/assignments; GET/POST /api/docks/maintenances | Allocate docks and record maintenance |
| Queue | GET /api/queue; GET /api/queue/me; PATCH /api/queue/{booking_id}/priority | Queue visibility and priority management |
| Operations | POST /api/operations/{booking_id}/check-in; POST /api/operations/{booking_id}/start; POST /api/operations/{booking_id}/complete | Check-in and operation lifecycle |
| Analytics | GET /api/analytics/overview; GET /api/analytics/report; GET /api/analytics/report.pdf | Dashboard metrics, reports and PDF export |
| Notifications | GET /api/notifications; POST /api/notifications/read | Read notifications and mark them read |
| Health | GET /health | Service status response |

Endpoint access depends on the signed-in user's role. The generated Swagger interface is available at /docs, with alternative documentation at /redoc. In local development these are normally http://localhost:8000/docs and http://localhost:8000/redoc.

An authenticated WebSocket connection at /ws delivers events such as booking:updated, queue:updated, dock:updated, qr:verified and notification. Events trigger relevant screen refreshes. The client supports reconnection with backoff.

## 7. User roles

| Role | Main capabilities |
| --- | --- |
| Driver | Register/login, manage trucks, book slots, view bookings, show/download QR passes, track queue position and receive notifications |
| Warehouse staff | View operational queues, verify passes, check in trucks, assign docks and start/complete operations |
| Administrator | View dashboards and analytics, manage users, warehouses, docks and slot settings, review bookings and audit records, and export reports |

## 8. Main project features

1. Role-based login and dashboards: driver, staff and administrator interfaces with backend permission checks.
2. Warehouse slot booking: select warehouse, date, available time, vehicle, operation type and goods details.
3. Conflict prevention: capacity checks and transaction locking help prevent overlapping truck bookings and slot overbooking.
4. QR gate passes: booking-specific tokens, QR image generation, PNG download, camera scanning and manual token/reference entry.
5. Date-aware verification: passes are valid on the booked warehouse calendar date, from local midnight to the following midnight. Duplicate check-in and cancelled passes are rejected.
6. Dock allocation: evaluate truck and operation compatibility, dock occupancy and maintenance when allocating docks.
7. Live queue: track waiting trucks, priority, position and estimated waiting time.
8. Operation tracking: staff check in arrivals and record loading/unloading start and completion.
9. Live notifications and updates: WebSocket events refresh operational information after committed changes.
10. Analytics and reporting: dashboard metrics, charts and downloadable PDF reports.
11. Audit history: record important actions and QR verification attempts with relevant actor and time information.
12. Responsive interface: layouts support desktop and mobile workflows; camera scanning offers manual-entry fallback.

## 9. Recent improvements present in the workspace

- India date correction: Northgate's configured time zone was changed from America/New_York to Asia/Kolkata. A 29 December pass had been rejected because it was still 28 December in New York. The demo seed now also uses Asia/Kolkata.
- Date regression coverage: an isolated test covers the actual 29 December India/New York boundary, alongside midnight, expiration, direct check-in and daylight-saving checks. All five gate-pass tests passed during the fix.
- Shared API fetching: concurrent GET requests can share a request and reuse short-lived responses scoped to the signed-in user. Mutations and live events invalidate cached reads.
- Navigation/loading improvements: page preloading, shared loading UI and deferred chart/camera-decoder loading are present in the frontend.
- Camera performance: QR decoding is limited to eight attempts per second with a maximum decoded frame dimension of 640 pixels.
- Delivery performance: GZip responses, production frontend builds and static-asset caching are configured.
- Queue performance checks: isolated tests are available for queue query counts, alongside PDF and gate-pass tests.

These items describe code present in the workspace. They do not imply that every local change has been deployed or that all test suites were run for this document.

## 10. Example workflow

1. A driver signs in and selects a warehouse and available slot.
2. The driver submits truck and goods details; the backend checks capacity and conflicts.
3. A confirmed booking receives a QR pass and queue entry.
4. On the booked date, warehouse staff scan the pass or enter its reference.
5. The backend checks booking status, warehouse access, pass identity and local date.
6. Staff confirm check-in, manage the dock assignment and begin the operation.
7. Queue, booking and notification views update through live events.
8. Staff complete the operation; administrators review metrics and export reports.

## 11. Testing and deployment

Frontend checks use TypeScript, ESLint, Vitest, React Testing Library and Playwright. Backend checks use pytest, isolated unittest tests, Ruff and mypy. Tests cover scenarios including booking conflicts, permissions, QR validation, queue behavior and reports. Some database integration tests truncate application tables and require a dedicated test database.

Docker Compose defines three services: PostgreSQL database, FastAPI API and Nginx-served frontend. Typical Compose addresses are http://localhost:8080 for the web application and http://localhost:8000 for the API. Vite development normally uses port 5173. Alembic manages database migrations. Configuration is loaded from environment variables and .env files.

## 12. Short presentation description

Our project, Dockline, is a Smart Warehouse Management System. We use React and TypeScript for the frontend, Python and FastAPI for the backend, and PostgreSQL for the database. REST APIs connect the frontend to the backend, while WebSockets provide live updates. The system supports warehouse slot booking, QR-based truck check-in, dock allocation, live queue tracking, notifications, analytics and PDF reports. Drivers, warehouse staff and administrators have different permissions and dashboards. Warehouse time zones ensure that appointments and QR passes follow the correct local date.

## Source references

This document was prepared from README.md, frontend/package.json, backend/requirements.txt, docker-compose.yml, backend/app/main.py, backend/app/api/, backend/app/models/, backend/app/services/, the frontend implementation and the gate-pass regression tests. It contains no database credentials or private access tokens.
