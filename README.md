# HealthTrack

A full-stack symptom tracker with patient and administrator accounts. A patient logs a symptom with a 1–10 severity score, reviews their history, and sees 30-day analytics with a Linear Regression trend that says whether recorded severity is rising, falling or stable.

> **Not a medical device.** The trend insight is a statistical summary of the numbers entered. It is **not** medical advice, a diagnosis or a prediction of health events. The sample records P001 and P002 are synthetic.

| | |
|---|---|
| **Live app** | https://healthtrack-two-rho.vercel.app (create a patient account, or log in as the administrator to see the sample patients P001 and P002) |
| **Live API** | https://healthtrack-211g.onrender.com/docs (free tier: the first request after a quiet period can take up to a minute) |
| **Stack** | React 19 · TypeScript · Vite · Tailwind CSS 4 · Recharts — FastAPI · Pydantic 2 · SQLAlchemy 2 · Alembic — MySQL 8+ — pandas · NumPy · scikit-learn |
| **Tests** | 86 backend tests (pytest + real MySQL test database) · 43 frontend tests (Vitest + Testing Library) |

![Dashboard](docs/screenshots/dashboard.png)

---

## Contents

1. [The problem](#the-problem)
2. [The solution](#the-solution)
3. [What makes it different](#what-makes-it-different)
4. [Checking the requirements](#checking-the-requirements)
5. [Features](#features)
6. [Architecture](#architecture)
7. [Database schema](#database-schema)
8. [API](#api)
9. [How the trend is calculated (ML)](#how-the-trend-is-calculated-ml)
10. [Run it locally](#run-it-locally)
11. [Tests](#tests)
12. [Deployment](#deployment)
13. [Key decisions and trade-offs](#key-decisions-and-trade-offs)
14. [Security considerations](#security-considerations)
15. [Limitations and future work](#limitations-and-future-work)
16. [AI Tools Usage](#ai-tools-usage)

---

## The problem

Patients often struggle to tell a doctor how their symptoms changed over time. At the consultation they remember how they feel today, but not when it started, how bad it was on earlier days, or whether it was getting better or worse. Notes in notebooks or scattered messages are hard to keep and hard to read, and the doctor rarely has a structured day-by-day history.

**Example.** Ravi has had a headache for several days:

| Day | Severity |
|---|---|
| Monday | 8/10 |
| Tuesday | 7/10 |
| Wednesday | 6/10 |
| Thursday | 4/10 |
| Friday | 7/10 |

On Saturday the doctor asks: *"How has your headache been over the last few days? Is it getting better or worse?"* Ravi cannot recall each day. The real answer (it improved, then got worse again on Friday) is lost.

## The solution

HealthTrack lets the patient record each symptom when it happens, so the consultation uses recorded data instead of memory.

- **Patient:** creates an account, logs a symptom with a 1–10 severity (the server stamps the time), sees the full history oldest first, and a simple dashboard: a plain-language message, today's level, and a 30-day "How have you been feeling?" line chart.
- **Doctor / clinic (administrator account):** picks any patient and sees their history, daily averages, severity and symptom distributions, and the trend.
- **Trend (ML):** a scikit-learn Linear Regression on daily averages says whether recorded severity is increasing, decreasing or stable, and how clear that pattern is. It summarises the numbers entered; it does not diagnose.

With Ravi's entries, the doctor sees the chart drop from 8 to 4 and rise to 7 on Friday, and can ask the right follow-up questions.

## What makes it different

1. **Recorded history, not memory.** Every entry is stored with a server-set time, so the history is complete, in order, and cannot be back-dated from the phone.
2. **Two views of the same data.** The patient sees only plain words: "You're feeling better than earlier this week", today's level, and one simple graph. The doctor sees the full detail: history, distributions, slope, R² and evaluation numbers.
3. **Honest insights.** With fewer than 5 days of data the app says "not enough data" instead of guessing; every trend shows how clear the pattern is (clear, fairly clear, unclear), so a weak trend is never shown as a confident one.
4. **Explainable ML, checked properly.** A Linear Regression the doctor can verify by eye on the chart, evaluated on the most recent days held out in time order and compared with a simple baseline.
5. **Safe by design.** A patient can only ever read their own records (checked on the server, not just hidden in the UI), and bad data is stopped in three layers: the form, the API and the database.

---

## Checking the requirements

| Requirement | Where | How it is verified |
|---|---|---|
| **Must:** data model with patient ID, description, severity (1–10), timestamp | `backend/app/models/symptom_log.py`, migration `0001` | `test_five_entries_for_one_patient_get_unique_timestamps`; a database `CHECK` also blocks severity outside 1–10 |
| **Must:** submit endpoint with validation | `POST /api/symptoms` | `201` with `"Symptom recorded successfully"`; `422` with "Symptom description cannot be empty." (empty or spaces) and "Severity must be a whole number from 1 to 10." (0, 11, -3, 7.5, "seven") |
| **Must:** all logs for a patient, sorted by timestamp ascending | `GET /api/symptoms/{patient_id}` | `test_history_is_sorted_by_timestamp_ascending` |
| **Should:** form plus table, latest at the bottom | **Log symptom** and **Symptom history** pages | `HistoryPage.test.tsx`: "latest entry at the bottom" |
| **Should:** error message on network or server failure | Log symptom form | `SymptomForm.test.tsx`: network failure keeps the input and shows the error |
| **Could:** line chart of average severity, last 30 days | Dashboard and **Analytics** | One point per day with entries (daily average), 30-day window |

**Login comes first.** Records are private, so every symptom endpoint needs a token (without one the API answers `401`). In the browser, click **Create an account**. With the API:

```bash
API=https://healthtrack-211g.onrender.com        # or http://localhost:8000
# 1. Create a patient account; the reply holds the token and your patient ID (for example P1005)
curl -s -X POST $API/api/auth/register -H "Content-Type: application/json" \
  -d '{"full_name":"Test Patient","username":"testpatient1","password":"<choose a password with a letter and a digit>"}'
TOKEN=<access_token from the reply>; PID=<patient_id from the reply>

# 2. Valid entry -> 201 "Symptom recorded successfully"
curl -s -X POST $API/api/symptoms -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"patient_id\":\"$PID\",\"symptom_description\":\"Headache\",\"severity\":6}"

# 3. Invalid entries -> 422 with a message
curl -s -X POST $API/api/symptoms -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"patient_id\":\"$PID\",\"symptom_description\":\"\",\"severity\":11}"

# 4. All entries for the patient, oldest first
curl -s $API/api/symptoms/$PID -H "Authorization: Bearer $TOKEN"
```

In the interactive docs (`/docs`), call `POST /api/auth/register` or `/api/auth/login`, copy `access_token`, click **Authorize**, paste it, and every endpoint can be tried from the page.

---

## Features

| Page | What it does |
|---|---|
| **Log in / Create account** | Anyone can create a **patient** account (full name, username, password) and gets their own patient ID (P1001, P1002, ...). Passwords are checked in the browser and on the server (8+ characters, a letter and a digit). Sessions last 8 hours. |
| **Dashboard** | **Patients see three things only:** a friendly message ("You're feeling better than earlier this week!"), their discomfort level today (for example 4/10 with its band) and a "How have you been feeling?" graph. No model, regression or accuracy terms are shown to patients anywhere. **Administrators** see the same patient view plus the full details: stats, the trend chart with the fitted line, the insight card with slope, R² and held-out error, recent entries and severity mix. |
| **Log symptom** | Patient ID, description (max 500 characters) and a 1–10 severity picker with labelled bands (mild, moderate, high, very high). Validation runs in the browser (Zod) and again on the server (Pydantic); server field errors are shown next to the field. The timestamp is set by the server, never by the client. |
| **History** | All entries for the patient, oldest first, as the API returns them. Search by text, filter by severity band and date range, jump to the latest entry. A table on desktop and stacked cards on phones. |
| **Analytics** | Daily average severity, daily entry count, severity distribution, symptom distribution, and, for administrators only, a "How the trend is calculated" panel with the model's slope, R², held-out error and baseline. |

Every page has loading, empty and error states. The API client separates network failure, timeout, validation, server error and "database unavailable", and the UI words each one differently. On a free hosting tier the API can take up to a minute to wake up, so after 4 seconds of loading the UI says so instead of looking frozen.

**Roles.** A **patient** sees and adds records only for their own patient ID: the ID is locked in the form and the server refuses anything else with `403`. An **administrator** sees every patient: the header has a searchable patient picker that lists every patient ID with the account name and entry count (the synthetic sample patients have fictional names and are marked "no login"), and the dashboard has **Edit name**, **Create login** (gives records such as P001 their own patient login, with a username and password the administrator chooses) and **Reset password** controls. The administrator account is created on start-up from `ADMIN_USERNAME` / `ADMIN_PASSWORD`; nobody can sign up as an administrator.

The seed data has **P001** (22 entries over 24 days with a falling trend) and **P002** (10 entries over about two weeks with a rising trend); log in as the administrator to view them. A new account shows the "not enough data yet" state until it has entries on 5 different days.

| Log symptom | History | Phone |
|---|---|---|
| ![Log symptom](docs/screenshots/log-symptom.png) | ![History](docs/screenshots/history.png) | ![Phone dashboard](docs/screenshots/mobile-dashboard.png) |

Analytics page: [docs/screenshots/analytics.png](docs/screenshots/analytics.png) · Login page: [docs/screenshots/login.png](docs/screenshots/login.png) · Administrator dashboard (patient view plus model details): [docs/screenshots/admin-dashboard.png](docs/screenshots/admin-dashboard.png)

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages] --> Hooks[usePatientData / useApiResource]
    Hooks --> Client[Axios API client<br/>typed ApiError]
  end
  Client -- JSON over HTTPS --> Routes
  subgraph FastAPI
    Routes[routes/symptoms.py<br/>routes/analytics.py] --> Schemas[Pydantic schemas<br/>validation]
    Routes --> Services[symptom_service<br/>analytics_service]
    Services --> ML[ml/: preprocessing,<br/>severity_model, insights]
    Services --> ORM[SQLAlchemy 2 models]
  end
  ORM --> DB[(MySQL<br/>symptom_logs)]
```

```
healthtrack/
├── backend/
│   ├── app/
│   │   ├── api/            # routes, auth dependencies (current user, admin, patient access)
│   │   ├── core/           # settings, security (scrypt hashing, JWT, login throttle), error handlers
│   │   ├── database/       # engine, session, TLS connect args
│   │   ├── models/         # SQLAlchemy models: SymptomLog, User
│   │   ├── schemas/        # Pydantic request/response models
│   │   ├── services/       # business logic: create/list symptoms, 30-day analytics
│   │   ├── ml/             # pandas preprocessing, Linear Regression, insight wording
│   │   └── main.py         # app factory: CORS, handlers, routers, /health
│   ├── alembic/            # migrations 0001_create_symptom_logs, 0002_create_users
│   ├── scripts/seed.py     # optional synthetic data for P001 and P002
│   └── tests/              # pytest suite (runs against a separate test database)
├── frontend/
│   └── src/
│       ├── pages/          # Dashboard, LogSymptom, History, Analytics, NotFound
│       ├── components/     # layout, ui, charts, dashboard, symptoms
│       ├── context/        # AuthContext (session), PatientContext, ToastContext
│       ├── hooks/          # useApiResource (stale-request guard, slow flag), usePatientData
│       ├── services/api.ts # Axios client + ApiError
│       ├── utils/          # validation (Zod), severity bands, formatting, filters, chart rows
│       └── __tests__/      # Vitest + Testing Library
├── docs/screenshots/
└── render.yaml             # Render blueprint for the API
```

Routes stay thin: they validate input and call a service. Services hold the logic and are the only layer that touches the database session. The ML code takes plain pandas/NumPy data and knows nothing about HTTP or SQL, so it is tested on its own.

---

## Database schema

Database `healthtrack_db`, created by the Alembic migrations `0001_create_symptom_logs` and `0002_create_users`:

```sql
CREATE TABLE symptom_logs (
  id                  INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  patient_id          VARCHAR(50)  NOT NULL,
  symptom_description VARCHAR(500) NOT NULL,
  severity            INT          NOT NULL,
  timestamp           DATETIME(6)  NOT NULL,          -- UTC, set by the server
  CONSTRAINT ck_symptom_logs_severity_range CHECK (severity BETWEEN 1 AND 10),
  INDEX ix_symptom_logs_patient_id_timestamp (patient_id, timestamp)
) CHARACTER SET utf8mb4;
```

```sql
CREATE TABLE users (
  id            INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(30)  NOT NULL UNIQUE,        -- stored lower-case
  full_name     VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,               -- scrypt with a random salt, never the password
  role          VARCHAR(20)  NOT NULL,               -- 'admin' or 'patient'
  patient_id    VARCHAR(50)  NULL UNIQUE,            -- a patient's own ID; NULL for admins
  created_at    DATETIME(6)  NOT NULL,
  CONSTRAINT ck_users_role CHECK (role IN ('admin', 'patient')),
  CONSTRAINT ck_users_patient_has_id CHECK (role = 'admin' OR patient_id IS NOT NULL)
);

CREATE TABLE patient_profiles (                     -- names for patient IDs that have records but no account
  patient_id VARCHAR(50)  NOT NULL PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  updated_at DATETIME(6)  NOT NULL
);
```

- The composite index serves the two real queries: "all entries for a patient in time order" and "a patient's entries since a date".
- The severity range is enforced three times: the browser form, the Pydantic schema and a database `CHECK` constraint, so bad data cannot get in even through another client.
- Timestamps are stored as naive UTC with microseconds. Every connection runs `SET time_zone = '+00:00'`, and the API returns ISO 8601 with a `Z`, so the browser shows local time correctly.

---

## API

Base URL locally: `http://localhost:8000`. Interactive docs: `/docs` (Swagger UI) and `/redoc`.

Every response uses one envelope:

```json
{ "success": true,  "message": "...", "data": ... }
{ "success": false, "message": "...", "errors": [ { "field": "severity", "message": "Severity must be a whole number from 1 to 10." } ] }
```

All symptom, analytics and patient endpoints need `Authorization: Bearer <access_token>` (from login or sign-up). In `/docs`, click **Authorize** and paste the token. Without it: `401`; a patient asking for another patient's records: `403`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| `POST` | `/api/auth/register` | Create a patient account (gets its own patient ID) and log in | `201` with token and user |
| `POST` | `/api/auth/login` | Log in with username and password | `200` with token and user; `401` wrong details; `429` after 5 failures in 15 min |
| `GET` | `/api/auth/me` | The logged-in account | `200` |
| `GET` | `/api/patients` | Every patient with name, account flag and entry count (**admins only**) | `200` |
| `PUT` | `/api/patients/{patient_id}/name` | Rename a patient: the account's name, or the display name of records without an account (**admins only**) | `200` |
| `POST` | `/api/patients/{patient_id}/account` | Create a login for an existing patient ID without one, such as P001; uses the saved name (**admins only**) | `201` |
| `PUT` | `/api/patients/{patient_id}/password` | Set a new password for a patient's login; also lifts a lock-out (**admins only**) | `200` |
| `POST` | `/api/symptoms` | Log a symptom | `201` with the saved entry |
| `GET` | `/api/symptoms/{patient_id}` | A patient's history, **oldest first** | `200` with a list (empty list if none) |
| `GET` | `/api/analytics/{patient_id}` | 30-day summary, distributions and trend | `200` |
| `GET` | `/health` | API and database status (no login needed) | `200` `{"status":"ok","database":"connected"}` or `503` |

**POST /api/symptoms**

```json
{ "patient_id": "P001", "symptom_description": "Headache after screen time", "severity": 6 }
```

| Field | Rule |
|---|---|
| `patient_id` | 1–50 characters, letters, digits, `-` and `_`, starts with a letter or digit. Trimmed and upper-cased (`p001` → `P001`). |
| `symptom_description` | Required, trimmed, 1–500 characters. |
| `severity` | Whole number 1–10. Strings like `"6"`, decimals and booleans are rejected. |
| any other field | Rejected (`extra = "forbid"`), including `timestamp`: the server sets it. |

Errors: `422` validation (all field problems at once), `404` unknown route, `503` database unreachable, `500` unexpected error. Error responses never include stack traces or SQL.

**GET /api/analytics/{patient_id}** returns (shortened):

```json
{
  "patient_id": "P001", "window_start": "2026-11-11", "window_end": "2026-12-10", "window_days": 30,
  "summary": { "total_entries_all_time": 22, "entries_last_30_days": 22, "days_with_entries_last_30_days": 18,
               "average_severity_last_30_days": 5.23,
               "most_frequent_symptom": { "symptom": "Fatigue after poor sleep", "count": 6 } },
  "daily": [ { "date": "2026-11-11", "average_severity": null, "entry_count": 0 }, "..." ],
  "symptom_distribution": [ { "symptom": "Fatigue after poor sleep", "count": 6 }, "..." ],
  "severity_distribution": [ { "severity": 1, "count": 0 }, "...", { "severity": 10, "count": 0 } ],
  "trend": {
    "status": "ok", "direction": "decreasing", "observed_days": 18, "min_days_required": 5,
    "slope_per_day": -0.2499, "change_per_week": -1.75, "r_squared": 0.905, "fit_quality": "strong",
    "evaluation": { "method": "chronological holdout (train on earlier days, test on later days)",
                    "train_days": 14, "test_days": 4, "mae": 0.32, "baseline_mae": 3.27, "beats_baseline": true },
    "summary": "Recorded severity has been falling by about 1.7 points per week across 18 days with entries.",
    "trend_line": [ { "date": "2026-11-16", "estimated_severity": 8.18 }, "..." ],
    "disclaimer": "This is a statistical summary of the severity numbers you recorded. It is not a diagnosis, ..."
  }
}
```

`trend.status` is `ok`, `insufficient_data` (fewer than 5 days with entries) or `no_data`.

---

## How the trend is calculated (ML)

The goal is a small, explainable baseline, not a clinical model.

1. **Window.** The last 30 days including today (UTC).
2. **Daily averages.** Entries are grouped by UTC day with pandas and averaged. Days with no entries are **left out**, not filled with zero: a missing day means "not logged", not "severity 0", and filling it would drag the line down.
3. **Feature and target.** `x` = days since the patient's first observed day in the window, `y` = that day's average severity. One patient's data only; patients never mix.
4. **Minimum data.** Fewer than 5 distinct days gives `insufficient_data` instead of a trend, because a line through 2–3 points is noise.
5. **Model.** scikit-learn `LinearRegression`. The slope is the change in severity per day; it is shown as points per week because that is easier to read.
6. **Direction.** A slope inside ±0.05 points/day (about ±1.5 points over 30 days) counts as **stable**; above it **increasing**, below it **decreasing**.
7. **Fit quality.** R² on the observed days: ≥ 0.5 strong, ≥ 0.2 moderate, otherwise weak. The UI shows the label next to the number, so a weak fit is never presented as a confident trend.
8. **Honest evaluation.** With 8 or more observed days, the most recent 25% of days (at least 2) are held out, the model is trained on the earlier days only, and its mean absolute error on the held-out days is compared with a naive baseline (predict the training mean). The split is chronological, never random, because a random split would let the model see the future.
9. **Trend line.** Drawn only across the observed span and clipped to 1–10. No forecasting beyond the last entry.

Why Linear Regression: the data is tiny (at most 30 points per patient), the question is "which way is it going", and a slope plus R² is something a patient or reviewer can understand and check by eye on the chart. A more complex model would overfit and be harder to explain.

---

## Run it locally

**Requirements:** Python 3.12, Node 22, MySQL 8 or newer.

### 1. MySQL

```sql
CREATE DATABASE healthtrack_db      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE healthtrack_test_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;  -- only for tests
CREATE USER 'healthtrack'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON healthtrack_db.*      TO 'healthtrack'@'localhost';
GRANT ALL PRIVILEGES ON healthtrack_test_db.* TO 'healthtrack'@'localhost';
```

### 2. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # then set DB_PASSWORD (and DB_PORT if not 3306)
alembic upgrade head              # creates the symptom_logs table
python -m scripts.seed            # optional: synthetic data for P001 and P002 (--reset to start over)
uvicorn app.main:app --reload     # http://localhost:8000/docs
```

Environment variables (`backend/.env`, real environment variables win):

| Variable | Default | Meaning |
|---|---|---|
| `ENVIRONMENT` | `development` | `production` makes the seed script refuse to run |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `127.0.0.1`, `3306`, —, —, `healthtrack_db` | MySQL connection |
| `TEST_DB_NAME` | `healthtrack_test_db` | Database the tests wipe and use; must differ from `DB_NAME` |
| `DB_SSL_CA` | empty | Path to the provider's CA certificate: TLS with server verification |
| `DB_SSL_REQUIRED` | `false` | TLS without certificate verification (fallback) |
| `JWT_SECRET` | random per run in development | Signs login tokens; **required** in demo/production (a long random value) |
| `JWT_EXPIRE_MINUTES` | `480` | Session length |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | empty | Creates this administrator on start-up if it does not exist (never changes an existing account) |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated browser origins allowed to call the API |

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env              # VITE_API_URL=http://localhost:8000
npm run dev                       # http://localhost:5173
```

---

## Tests

```bash
# Backend: needs the MySQL test database from step 1
cd backend
pip install -r requirements-dev.txt
pytest                            # 86 tests

# Frontend
cd frontend
npm test                          # 43 tests
npm run lint
npm run build                     # type-check + production build
```

**Backend (pytest + FastAPI TestClient, real MySQL).** The tests run against `healthtrack_test_db`, never the main database (a guard refuses to start if the names match). Tables are recreated per session and emptied before each test.

- Validation: missing fields, empty/whitespace description, 501-character description, severity 0/11/decimal/string/boolean, bad patient IDs, extra fields and client-supplied timestamps; the error envelope and friendly messages.
- Behaviour: `201` on create, server-set UTC timestamp, patient ID normalisation, history in ascending order, patient isolation, empty history, `/health` up and down (`503`), database errors mapped to `503` without leaking details.
- Analytics: 30-day window edges, daily averages with missing days as `null`, distributions, most frequent symptom grouping (case-insensitive).
- Accounts: salted hashing, tampered tokens, sign-up rules (weak passwords, duplicate usernames, no self-chosen role), login with the same answer for a wrong password and an unknown user, the 5-failure lock-out, `401` on every protected endpoint, a patient limited to their own records (`403` otherwise), and the administrator's patient list.
- ML: increasing/decreasing/stable directions, the 5-day minimum, missing days not treated as zero, R² labels, chronological holdout and baseline, trend line clipped to 1–10.

**Frontend (Vitest + Testing Library).** Login and sign-up (validation, wrong password, taken username, redirect after login), the patient ID locked for patients, form validation messages, a successful submit and reset, server field errors shown on the right field, network failure keeping the user's input, double-submit protection, history ordering, filters and empty/error states, and the API client's error classification.

Before submission the full stack was also checked end to end with Playwright against the real API and MySQL (submit → stored → appears last in history; network failure; server error; empty, insufficient-data and connection-problem states), and screenshots were reviewed in Chrome and WebKit at 360–1440 px wide.

---

## Deployment

| Part | Host | Config |
|---|---|---|
| Database | Managed MySQL 8 (Aiven free tier) over TLS | CA certificate as a secret file |
| API | Render web service | [`render.yaml`](render.yaml) |
| Frontend | Vercel | [`frontend/vercel.json`](frontend/vercel.json) (SPA rewrite) |

1. **Database.** Create a MySQL service and download its CA certificate. Note host, port, user, password.
2. **API on Render.** New → Blueprint → this repository (or a web service with root directory `backend`). Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `CORS_ORIGINS`, `JWT_SECRET` and `ADMIN_PASSWORD` (Render's **Generate** button makes strong random values; the admin password can be read later in the dashboard), and add the CA file as a secret file named `ca.pem` (served at `/etc/secrets/ca.pem`, which `DB_SSL_CA` points to). The start command runs `alembic upgrade head` before `uvicorn`, so the schema is always current. Health check: `/health`.
3. **Demo data.** The demo start command also runs `python -m scripts.seed`, which only fills P001/P002 when they have no entries, so restarts never duplicate data. Migration `0004` is a one-time demo step that topped up every patient existing at that moment to at least 10 synthetic entries on different days; it adds nothing to later sign-ups and is skipped with `ENVIRONMENT=production`. The script refuses to run when `ENVIRONMENT=production`; this deployment uses `ENVIRONMENT=demo`.
4. **Frontend on Vercel.** Import the repository with root directory `frontend`, framework Vite, and set `VITE_API_URL` to the Render URL. Then put the Vercel URL in the API's `CORS_ORIGINS`.

---

## Key decisions and trade-offs

- **Server-owned timestamps.** The client cannot send a timestamp (rejected, not ignored), so history order cannot be faked and clock skew on the phone does not matter. Stored in UTC; shown in the browser's local time.
- **Accounts with two roles, enforced by the API.** The browser hides what a patient may not use, but the server is what refuses it, so a hand-made request gets `403`. New patients get a generated ID, so nobody can claim an existing patient's records by typing their ID.
- **Append-only entries.** The spec asks for create and read only. No update or delete endpoints were added, which also keeps the history trustworthy.
- **Validation in three layers.** Zod gives instant feedback in the form; Pydantic is the real gate (`StrictInt` so `"6"` and `6.5` fail, `extra="forbid"`); the database `CHECK` protects against any other writer.
- **One response envelope** with field-level errors, so the frontend maps server errors to the exact input without parsing messages.
- **Patient ID in the path is validated** with the same pattern as the body and upper-cased, so `p001` and `P001` are the same patient everywhere.
- **Missing days are gaps, not zeros** in the ML and the charts (the line connects observed days; the bars show 0 entries).
- **Linear Regression with guard rails** (minimum days, stable band, R² label, chronological holdout against a baseline) rather than a bigger model: small data, explainable output.
- **Alembic migrations** instead of `create_all()` at startup, so the schema has a history and the deployment upgrades safely; `alembic check` confirms the model and migration match.
- **Tests on real MySQL**, not SQLite, because the check constraint, `DATETIME(6)` and time-zone behaviour are MySQL-specific.
- **Restrained UI.** One blue for actions and the observed line, one teal for the model, a severity scale for scores; self-hosted Inter so text renders the same on every browser.

---

## Security considerations

- **Authentication:** passwords are hashed with scrypt and a random salt (standard library, no plain text anywhere); logins return a signed JWT (HS256, 8-hour expiry) checked on every request. A wrong password and an unknown username get the same message and take the same time, so usernames cannot be probed. Five failed logins lock that username for 15 minutes (`429`).
- **Authorisation on the server**, not just in the UI: a patient token only reaches its own patient ID (`403` otherwise); the patient list is admin-only; nobody can sign up as an admin.
- **Token storage:** the session is kept in `localStorage` so it survives a refresh; that is readable by scripts on the page, which is acceptable here because React escapes all output. A production system should prefer an `HttpOnly` cookie with CSRF protection.
- **No compliance claim.** The project is not HIPAA, GDPR or DPDP compliant, has no audit log or password reset yet, and should not hold real health data without them.
- **Input validation** on every field and on the path parameter; unknown fields rejected; length limits match the column sizes.
- **SQL injection:** all queries go through SQLAlchemy with bound parameters; no string-built SQL.
- **XSS:** React escapes all rendered text; no `dangerouslySetInnerHTML`.
- **No information leakage:** database and unexpected errors return a generic message; details go to the server log only.
- **CORS** allows only the configured origins, only `GET`/`POST`, only the `Content-Type` header.
- **Secrets** live in environment variables and Render secret files; `.env` files are git-ignored and only `.env.example` is committed.
- **TLS to the database** in production with CA verification (`DB_SSL_CA`).
- **The seed script refuses to run** with `ENVIRONMENT=production`.

---

## Limitations and future work

- Password reset by email, audit logging, refresh tokens in `HttpOnly` cookies, and a shared (Redis) store for the login lock-out when running more than one server.
- Pagination for long histories (the history endpoint returns all entries, which is fine at demo scale).
- Edit/delete with an audit trail if the product needs corrections.
- Time-zone aware day grouping per patient (days are UTC today, so an entry late at night in India can count towards the next UTC day).
- Better models once there is more data: robust regression or a rolling median to reduce the effect of single outlier days, per-symptom trends, confidence intervals for the slope.
- CI pipeline (GitHub Actions) running both test suites against a MySQL service container.

### Planned feature advancements

1. **Doctor accounts and dashboard:** a separate doctor role that sees only the patients who granted access.
2. **Patient-controlled access:** patients grant or revoke a doctor's access to their records at any time.
3. **Consultation reports:** a downloadable PDF with the symptom history and graphs, ready to share with a doctor.
4. **7-day progress view:** a short-term graph next to the 30-day one.
5. **Richer insights:** per-symptom trends and frequency alerts, still as plain summaries, never a diagnosis.

---

## AI Tools Usage

**Tool:** Claude Code (Anthropic), model Claude Opus 5.5, used as a coding agent in the terminal and VS Code.

**What it was used for**

- Turning the assignment into a plan: data model, API contract, page list and the ML approach.
- Writing most of the code: backend (models, schemas, services, ML module, error handling, migration, seed script), frontend (pages, components, API client, validation) and both test suites.
- Running and fixing: the tests, lint, type-check and build; end-to-end checks with Playwright; screenshots in Chrome and WebKit at phone and desktop sizes; this README and the deployment config.

**How the output was checked rather than trusted**

- Everything was run, not just generated: 86 backend tests against a real MySQL test database, 43 frontend tests, ESLint and TypeScript with zero warnings, `alembic check` (model and migration match), and a 13-step end-to-end run against the real stack.
- The ML numbers were checked against the chart: the seeded P001 data falls by design, and the model reports a decreasing trend with R² ≈ 0.9 and a held-out error far below the baseline; an account with entries on fewer than 5 days correctly reports "not enough data".
- Problems found during review and fixed: a Vitest hook that silently broke mocks (`mockReset` returned from `beforeEach`), Tailwind 4 rejecting custom classes inside `@layer components`, thin font rendering in Safari (switched to self-hosted static Inter), and mobile layout issues (truncated stats, wrapping labels).

**Design choices made deliberately, not by default**

- Rejecting client timestamps instead of ignoring them, missing days as gaps instead of zeros, a chronological (not random) holdout, and labelling fit quality so a weak trend is not shown as a confident one.

**What I take responsibility for:** every file in this repository; I have read the code and can explain how each part works and why it was built that way.
