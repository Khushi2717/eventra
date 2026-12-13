# Eventra — Event Ticket Booking System

Eventra is a full-stack event ticket booking app built for the Incubyte Software Craftsperson Apprenticeship
(*Event Ticket Booking System – TDD Kata*). People browse upcoming events, book tickets, and cancel before the
event starts. Admins manage events and seat inventory. Seat counts can never go negative, even when many people
book the last tickets at once.

## Features

- Register / log in with JWT; passwords hashed with bcrypt; protected routes; admin-only operations enforced on the server
- Events: search (name or venue), filter by category, date range and price range, sort; sold-out and started indicators
- Booking with a confirmation step and live total; price at time of booking is stored on the booking
- My Bookings with cancel (only before the event starts); cancelled seats return to inventory; no double cancellation
- Admin dashboard: stats, create / edit / delete events, add seats
- Loading skeletons, empty states, error states, toasts, accessible dialogs, responsive layout

## Screenshots

Captured from the running app (headless Chromium, real backend and PostgreSQL).

| | |
|---|---|
| ![Landing](docs/screenshots/01-landing.png) | ![Events](docs/screenshots/03-events.png) |
| ![Event detail](docs/screenshots/06-event-detail.png) | ![Booking confirmation](docs/screenshots/07-booking-confirm.png) |
| ![My bookings](docs/screenshots/09-my-bookings.png) | ![Admin](docs/screenshots/13-admin.png) |
| ![Register validation](docs/screenshots/02-register-validation.png) | ![Empty search](docs/screenshots/05-events-empty.png) |
| ![Sold out](docs/screenshots/11-sold-out.png) | ![Mobile](docs/screenshots/15-mobile-events.png) |

More are in `docs/screenshots/`.

## Technology

| Layer | Choice |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS 4, Framer Motion, Lucide, React Router, TanStack Query |
| Backend | Python 3.11+ (developed on 3.12, also run on 3.11), FastAPI, SQLAlchemy 2, Pydantic 2, PyJWT, bcrypt |
| Database | PostgreSQL 16 (production, Docker) · SQLite file (local dev). Alembic migrations |
| Tests | pytest + pytest-cov · Vitest + React Testing Library |

## Architecture

```
backend/app
  api/        HTTP layer: routers + dependencies (auth, admin guard, DB session). No business rules.
  services/   Business rules: AuthService, EventService, BookingService, AdminService
  models/     SQLAlchemy tables (User, Event, Booking)
  schemas/    Pydantic request/response models (input validation)
  core/       config, security (hashing/JWT), database, error types, UTC datetime column type
frontend/src
  pages/ components/ context/ (auth) lib/ (api client, queries, formatting, validation)
```

Key decisions:

- **No overselling.** Booking runs `UPDATE events SET seats = seats - n WHERE id = ? AND seats >= n` and checks the row count,
  inside one transaction with the booking insert. Cancellation flips `status` with a conditional update, so two simultaneous
  cancels cannot both restore seats. A test fires 20 concurrent bookings for 5 seats and expects exactly 5 successes.
- **Time.** Datetimes must carry a timezone, are stored as UTC, and compared against `now()` in UTC on the server.
  The browser shows local time.
- **Insecure object references.** Cancelling someone else's booking returns 404, so booking IDs can't be probed.
- **Roles.** The role is never read from client input. Emails listed in `ADMIN_EMAILS` become admins when they register.
- **Events are protected.** The assessment marks Events as protected, so every events endpoint needs a valid token
  (writes also need admin). The landing page is public but only shows promotional content until you sign in.

## Database

```
users(id, name, email UNIQUE, password_hash, role, created_at)
events(id, code UNIQUE, name, venue, category, starts_at, ticket_price, seats_available, description, image_url)
   CHECK seats_available >= 0, ticket_price >= 0; indexes on code, name, category, starts_at
bookings(id, reference UNIQUE, user_id -> users, event_id -> events, tickets, unit_price, total_price,
         status 'confirmed'|'cancelled', booked_at, cancelled_at)
   CHECK tickets >= 1, status in (...); index (user_id, booked_at), event_id
```

Foreign keys use `RESTRICT`, so an event that has bookings cannot be deleted (the API returns 409).

## API

All routes are under `/api`. Errors always look like `{"error": {"code": "...", "message": "..."}}`.
Interactive docs: `http://localhost:8000/docs`.

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | 201; 409 if email exists; 422 on weak password |
| POST | `/auth/login` | public | returns `access_token` and user |
| GET | `/auth/me` | user | current user |
| POST | `/events` | admin | 201; 409 duplicate code |
| GET | `/events` | user | upcoming events, soonest first |
| GET | `/events/search` | user | `q` (name or venue), `venue`, `category`, `date_from`, `date_to` (timezone required), `min_price`, `max_price`, `include_past` |
| GET | `/events/{id}` | user | |
| PUT | `/events/{id}` | admin | 409 duplicate code |
| DELETE | `/events/{id}` | admin | 204; 409 if bookings exist |
| POST | `/events/{id}/book` | user | body `{"tickets": n}`; 422 invalid n; 409 sold out / not enough seats / started |
| POST | `/events/{id}/add-seats` | admin | body `{"seats": n}` |
| GET | `/bookings/me` | user | newest first |
| POST | `/bookings/{id}/cancel` | owner | 404 if not yours; 409 if already cancelled or event started |
| GET | `/admin/stats` | admin | totals and per-event sales |

## Business rules (all covered by tests)

Unique event IDs and codes (create and update) · whole-number tickets ≥ 1 · never more than available seats ·
rejected requests leave seats unchanged · no booking of started/past events · booking stores user, event, tickets,
total, unit price at booking time, timestamp and status · only the owner can cancel, only before the event starts ·
cancel restores seats · no double cancel · sold-out events reject bookings.

## Run it locally

Prerequisites: Python 3.11 or 3.12, Node 20+ (22 used), npm. PostgreSQL is optional locally (SQLite works out of the box).
Python 3.14 has not been tested; use 3.11 or 3.12 (on Windows: `py -3.11 -m venv .venv`).

**Backend** (terminal 1, from the repo root)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # then edit JWT_SECRET and ADMIN_EMAILS
alembic upgrade head                 # create the tables
python -m app.seed                   # optional demo data + demo accounts
uvicorn app.asgi:app --reload        # http://localhost:8000/docs
```

**Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev                          # http://localhost:5173 (proxies /api to port 8000)
```

Demo accounts after seeding (password `Eventra#2026`): `demo@eventra.dev` (user) and the email you put in
`ADMIN_EMAILS` (default `admin@eventra.dev`, admin).

**Using PostgreSQL instead of SQLite:** set `DATABASE_URL=postgresql+psycopg2://USER:PASSWORD@localhost:5432/DBNAME`
in `backend/.env`, create the empty database, then run `alembic upgrade head`.

**Docker** (not verified in the build environment; see the test report):

```bash
cp .env.example .env     # set POSTGRES_PASSWORD and JWT_SECRET
docker compose up --build
# open http://localhost:8080  ·  optional demo data: docker compose exec backend python -m app.seed
```

## Tests

```bash
cd backend && pytest --cov=app                  # 52 tests
TEST_DATABASE_URL=postgresql+psycopg2://user:pass@localhost:5432/eventra_test pytest   # run on PostgreSQL
cd frontend && npm test                          # 56 tests
npm run lint && npm run typecheck && npm run build
```

Results are in [docs/test-report.md](docs/test-report.md): backend 52/52 (97% coverage), frontend 56/56 (97% statements).

Both suites were also run on a Windows 11 machine (Python 3.11.9, Node 22, India Standard Time): backend 52/52, frontend 56/56. That run found two real bugs (missing `tzdata` on Windows; a filter race in the events search), both fixed with tests.

## My AI Usage

**Tools:** Claude (Anthropic), used in one long chat conversation. ChatGPT (OpenAI) was used to review the wording of the "My AI Usage" section. No other AI tools were used.

**How I used it**
Claude was my main development tool. I gave it the assessment and my requirements, and it generated the
architecture, the tests (written before the implementation), the backend and frontend code, the database
migrations, the Docker configuration and the documentation. I did not write the code myself. My role was to
direct the work, run it, check it against the assessment, and test it independently on my own machine.

**What I did myself**
- Environment-specific testing: ran both the backend and frontend test suites on my Windows machine
  (Python 3.11, India timezone).
- Bug discovery: running the tests on Windows exposed two issues that Claude's Linux environment had not shown:
  missing timezone data for the seed script, and a race condition where a delayed search-box update could
  overwrite a selected category filter. Claude diagnosed the causes and wrote the fixes; I applied them and
  confirmed they work.
- Test verification: confirmed that all 52 backend and 56 frontend tests pass on my machine after the fixes.
- Manual testing: personally tested registration, login, searching, filtering, booking, cancellation, seat
  availability updates, the sold-out button and the admin workflows (adding seats, creating, editing and
  deleting events).
- Responsive testing: checked the phone-sized layout in the browser's developer tools.
- Usability: I could not find the Add seats button because the admin icons had no labels; Claude added
  tooltips and I checked them.
- Repository management: ran the commands that removed generated coverage files from Git (Claude spotted
  them) and added ignore rules; created the GitHub repository; when GitHub rejected my push because of a
  private email address, I rewrote the commit author email using a backup branch and checked that no file
  contents changed.
- Final validation: re-ran the tests and re-checked the application after each change.

**What I reviewed and understand**
I tested the behaviour of authentication, search and filtering, booking and cancellation with seat counts,
admin event management and the frontend interactions by using the application. I have not read all of the
generated code line by line.

**What I learned**
Passing tests in one environment do not guarantee that an application works everywhere. I learned the value
of testing on a second machine, how asynchronous frontend updates can cause race conditions, why generated
files and private email addresses matter in a Git repository, and the importance of testing complete user
workflows and not only unit tests.

**Effect on speed and quality**
AI made building this much faster. Its code cannot be accepted without checking, so my main contribution was
independent testing: finding problems the first version missed, applying and validating the fixes, and
confirming the final behaviour by hand.

**Prompt history:** the Claude and ChatGPT conversation exports are not included in this repository; the `prompts/` folder is empty.

## Git

Every commit made with Claude's help carries the trailer `Co-authored-by: Claude <AI@users.noreply.github.com>`.
Check with: `git log --format=%B | grep -c "Co-authored-by"`. The first commit is dated 11 Dec 2026, after the
assessment was received on 10 Dec 2026. Run `git log --oneline` to see the red/green pattern
(`test: ... (red)` followed by `feat/fix: ... (green)`).

## Deployment

Not deployed. No live URL is claimed.
