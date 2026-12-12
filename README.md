# MintPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built with **TypeScript**, **Node.js**, **Express**, **PostgreSQL** (`pg` + SQL migrations), **React**, **Vite**, and **Tailwind CSS**.

---

## Project Overview & Architecture

The application enforces strict server-side validation, role-based access control (`user` and `admin`), and transactional seat locking in PostgreSQL so concurrent bookings never oversell seats.

```text
├── backend/
│   ├── migrations/
│   │   ├── 001_init.sql              # users, events, bookings tables, CHECK/FK constraints, indexes
│   │   ├── 002_unique_indexes.sql    # case-insensitive unique indexes for email and event_code
│   │   └── 003_event_currency.sql    # per-event currency and booking-time currency snapshot
│   ├── src/
│   │   ├── config/env.ts             # Environment variable loader and validation
│   │   ├── db/
│   │   │   ├── pool.ts               # pg Pool and withTransaction helper
│   │   │   ├── migrate.ts            # SQL migration runner with schema_migrations table
│   │   │   └── seedAdmin.ts          # Idempotent admin seeder using env credentials
│   │   ├── middleware/
│   │   │   ├── auth.ts               # JWT verification & requireAdmin guard
│   │   │   └── errorHandler.ts       # AppError hierarchy, Zod & PostgreSQL error mapping
│   │   ├── validators/               # Zod request/query schemas
│   │   ├── repositories/             # Parameterized SQL queries & row locks (FOR UPDATE)
│   │   ├── services/                 # Business logic & atomic transactions
│   │   ├── controllers/              # HTTP request/response handlers
│   │   ├── routes/                   # Express routers
│   │   ├── app.ts                    # Express app factory
│   │   └── server.ts                 # HTTP server entrypoint
│   └── tests/                        # Vitest + Supertest integration & concurrency suite
├── frontend/
│   └── src/
│       ├── context/AuthContext.tsx   # JWT + user session state
│       ├── lib/api.ts                # Typed API client
│       ├── components/               # Navbar, AuthModal, EventFilters, EventCard,
│       │                             # EventDetailModal, MyBookingsView, AdminEventsView
│       └── App.tsx
├── docs/screenshots/                 # Captured application screenshots
├── prompts/                          # Unedited AI session transcript export
├── docker/postgres/init.sql          # Creates event_booking_test DB alongside event_booking
├── docker-compose.yml                # Local PostgreSQL 16 service
└── .env.example                      # Environment template (no real secrets)
```

### Concurrency & Atomicity Design

- **Booking (`POST /api/events/:id/book`)** runs inside a single PostgreSQL transaction (`BEGIN` ... `COMMIT`/`ROLLBACK`):
  1. Acquires a pessimistic row lock (`SELECT ... FROM events WHERE id = $1 FOR UPDATE`).
  2. Verifies the event exists, has not started (`event_date > NOW()`), and has enough `available_seats`.
  3. Performs a conditional decrement (`UPDATE events SET available_seats = available_seats - $1 WHERE id = $2 AND available_seats >= $1 AND event_date > NOW()`), backed by a database `CHECK (available_seats >= 0)` constraint.
  4. Computes `unit_price` and `total_price` using integer cents, snapshots the event's `currency`, and inserts the `confirmed` booking record.
- **Cancellation (`POST /api/bookings/:id/cancel`)** locks both booking and event rows (`FOR UPDATE OF b, e`), verifies ownership (`user_id`), single cancellation (`status = 'confirmed'`), and timing (`event_date > NOW()`), then updates the booking and restores seats atomically.
- **Event Deletion (`DELETE /api/events/:id`)** checks for booking history and relies on `ON DELETE RESTRICT` in PostgreSQL so events with bookings cannot be silently deleted.

### Date, Timezone & Currency Conventions

- **Storage & API:** PostgreSQL stores all timestamps in `TIMESTAMPTZ` (UTC), and the API accepts/returns ISO-8601 UTC strings. Events store `currency` (`INR`, `USD`, `EUR`, or `GBP`, defaulting to `USD` if omitted), and each booking snapshots `unit_price`, `total_price`, and `currency` at booking time so later event price or currency edits never alter past bookings.
- **UI Display & Input:** All event dates, booking timestamps, search date-range inputs, and admin event forms convert to and display in **`Asia/Kolkata` (`IST`, UTC+05:30)** with an explicit `IST` label for consistency across every screen.

---

## Prerequisites

- **Node.js** 20+ (tested on v22.18.0) and **npm**
- **PostgreSQL 16+** (via **Docker Desktop / Docker Compose** or a local PostgreSQL installation)

---

## Local Setup

1. **Create your environment file** (never commit `.env` with real secrets):

   ```bash
   cp .env.example .env
   ```

   Update `JWT_SECRET`, `DATABASE_URL`, `TEST_DATABASE_URL`, and `ADMIN_*` values in `.env` if needed.

2. **Install dependencies** for both workspaces:

   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```

3. **Start PostgreSQL with Docker Compose:**

   ```bash
   docker compose up -d
   ```

   This starts PostgreSQL on port `5432` and initializes both `event_booking` and `event_booking_test` databases via `docker/postgres/init.sql`.

   > **Using a local PostgreSQL installation instead of Docker?**
   > Ensure PostgreSQL is running, create the `event_booking` and `event_booking_test` databases, and update `DATABASE_URL` and `TEST_DATABASE_URL` in `.env` with your local username, password, and port.

4. **Run database migrations:**

   ```bash
   npm run migrate
   ```

5. **Seed an admin user** (reads `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from environment variables):

   ```bash
   npm run seed:admin
   ```

---

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend Vite dev server (http://localhost:5173, proxies /api -> :4000)
npm run dev:frontend
```

To create production builds of both packages:

```bash
npm run build
```

---

## Running Tests

Backend integration and concurrency tests run with **Vitest** and **Supertest** against a real PostgreSQL test database (`TEST_DATABASE_URL`):

```bash
# Backend integration & concurrency tests (PostgreSQL)
npm test

# Frontend React component tests (Vitest + React Testing Library)
npm run test:frontend

# Coverage reports for both backend and frontend
npm run test:coverage

# Frontend date/timezone & currency formatting unit tests
node --experimental-strip-types --test frontend/src/lib/format.test.ts
```

Test coverage includes:
- User registration, bcrypt password hashing, duplicate email conflicts, validation, login, JWT verification, and blocking self-assigned admin roles
- Admin-only event creation/update/delete authorization, unique event codes, per-event `currency` validation (`USD`, `INR`, `EUR`, `GBP`), upcoming-only listing, multi-criteria search/filtering, metadata update restrictions (`availableSeats` locked), seat additions, and blocking deletion of events with booking history
- Booking validation, past-event rejection, booking-time price & currency snapshots, owner-only cancellation, pre-start cancellation rules, seat restoration, and double-cancellation prevention
- Concurrent booking race-condition protection, concurrent cancellation protection, and transactional rollback atomicity
- Frontend `IST` (`Asia/Kolkata`) date/time round-trips, `INR`/`USD`/`EUR`/`GBP` currency formatting, and React component flows (`EventCard`, `EventFilters`, `EventDetailModal`, `MyBookingsView`, `AdminEventsView`, `AuthModal`)

---

## Test Report

Latest verified results observed locally:

| Suite | Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| Backend Unit & API Config Tests (mocked `pg`) | `npm --prefix backend exec vitest run tests/config.test.ts tests/health.test.ts tests/authDemo.test.ts` | **3 files passed, 12 tests passed** | Covers env/CORS/SSL pooling, `/api/ping` & `/api/health`, and dual-role `/api/auth/demo` |
| Backend Integration & Concurrency (PostgreSQL) | `npm test` (`auth`, `events`, `bookings`, `concurrency`) | Requires local/test Postgres (`TEST_DATABASE_URL`) | Previously verified **4 files, 21 tests passed** when local Postgres was running |
| Frontend Component & API Client Tests (jsdom) | `npm run test:frontend` | **8 files passed, 17 tests passed** | Covers auth modal, dual-role demo login, filters, booking modal, bookings view, admin studio, and API base normalization |
| Frontend Timezone & Currency Helpers | `node --experimental-strip-types --test frontend/src/lib/format.test.ts` | **4 tests passed** | Covers `IST` (`Asia/Kolkata`) conversions and `INR`/`USD`/`EUR`/`GBP` formatting |
| TypeScript & Vite Builds | `npm run build` | **Passed** (`tsc -p tsconfig.json` + `tsc -b && vite build`) | — |

---

## Production Deployment (Neon + Render + Vercel)

- **PostgreSQL (Neon):** Uses pooled `DATABASE_URL` for runtime queries and direct `DATABASE_URL_UNPOOLED` for schema migrations ([pool.ts](backend/src/db/pool.ts), [env.ts](backend/src/config/env.ts)).
- **Backend (Render Web Service, root `backend`):**
  - Build: `npm ci --include=dev && npm run build`
  - Start: `npm start` (`node dist/server.js`)
  - Migrations / Admin Seed: `npm run migrate:prod` / `npm run seed:admin:prod`
  - Health Check: `/api/health` (DB connectivity) · Keep-Alive Ping: `/api/ping` (DB-free liveness)
  - Env vars: `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `JWT_SECRET`, `CORS_ORIGIN`, `ALLOW_DEMO_LOGIN=true` (set `false` to disable demo logins)
- **Frontend (Vercel, root `frontend`):**
  - Build: `npm run build` · Output: `dist`
  - Env var: `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com`

---

## API Endpoint Summary

> **Authorization Note:** All event, booking, and cancellation endpoints require JWT authentication (`Bearer <token>`), and event creation, metadata updates, seat additions, and deletion additionally enforce admin privileges (`role === 'admin'`).

### Health & Liveness
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ping` | Public | Lightweight liveness check without querying PostgreSQL (safe for keep-alive pings) |
| `GET` | `/api/health` | Public | Verifies API and PostgreSQL connectivity (`SELECT 1`) |

### Authentication
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `user` account (ignores any `role` in body) |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive a JWT |
| `POST` | `/api/auth/demo` | Public | Optional 1-click demo login for `{ "role": "user" \| "admin" }` when `ALLOW_DEMO_LOGIN` is enabled |

### Events
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | User / Admin (JWT) | List upcoming events ordered by `eventDate` |
| `GET` | `/api/events/search` | User / Admin (JWT) | Filter by `name` (or `q`), `venue`, `category`, `currency`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `includePast` |
| `GET` | `/api/events/:id` | User / Admin (JWT) | Fetch single event details |
| `POST` | `/api/events` | Admin | Create an event (`409` on duplicate `eventCode`, `400` on past `eventDate`) |
| `PUT` | `/api/events/:id` | Admin | Update event metadata (`400` if `availableSeats` is included or moving `eventDate` to past) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event (`409` if event has booking history) |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add `{ "seats": <int >= 1> }` to `availableSeats` |

### Bookings
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | User / Admin | Book `{ "tickets": <int >= 1> }` for an upcoming event |
| `GET` | `/api/bookings/me` | User / Admin | List authenticated user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel confirmed booking before event start and restore seats |

---

## Screenshots

### Upcoming Events Dashboard
![Upcoming Events Dashboard](docs/screenshots/upcoming-events.png)

### Booking Dialog (Before Confirming)
![Booking Dialog Before Confirming](docs/screenshots/booking-dialog.png)

### My Bookings
![My Bookings](docs/screenshots/my-bookings.png)

### Admin Studio
![Admin Studio](docs/screenshots/admin-studio.png)

---

## My AI Usage

### AI tools used

I used Google Antigravity as my primary coding assistant. I also used ChatGPT to clarify assessment requirements, prepare prompts for Antigravity, and understand testing and submission steps.

### How I used AI

Antigravity assisted with building the MintPass application, including the backend API, PostgreSQL migrations, authentication, booking and cancellation logic, React interface, and tests. I also asked it to investigate issues I noticed while using the app, including date and currency display and content that appeared cut off at higher zoom levels.

ChatGPT helped me break down the assessment requirements, draft prompts for Antigravity, and understand the remaining verification and submission tasks.

### Verification and ownership

I inspected the running application in Chrome and reported issues I observed, including content that appeared cut off at increased zoom. I asked Antigravity to investigate the scrolling behavior and verify that the final items on each page remained reachable.

Antigravity reported that the backend tests, frontend tests, formatter tests, and production build passed. I reviewed the reported results and screenshots. I am responsible for the final submission and will make sure its documentation reflects the checks and behavior I have actually reviewed.

The initial implementation was not committed incrementally, so the current Git history does not demonstrate a complete Red-Green-Refactor sequence. I will not present it as evidence of one.

### Reflection

AI helped me make progress faster and gave me a way to investigate issues as I encountered them. This process also showed me that generated code and test reports need to be checked against the assessment and the running application. I am continuing to review the implementation so I can explain its design choices, business rules, and tests in an interview.

---

## Submission Checklist

1. Complete the **My AI Usage** reflection above so it accurately reflects your own review and workflow.
2. Export/refresh all AI session transcripts into `prompts/` (with any credentials or local file paths redacted if needed) after finishing the conversation.
3. Stage and commit your work with the assessment's `Co-authored-by:` trailer, then push to GitHub (or generate a `.bundle` with `git bundle create <your-full-name>.bundle --all`).