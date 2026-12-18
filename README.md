# Cohab

Cohab helps students find roommates who fit their budget and daily routine. Students can offer a room, look for an available room or find someone to house-hunt with. The pilot serves students at Christ University in Bengaluru.

[Open Cohab](https://cohab-wbf5.onrender.com/) · [Run locally](#run-locally) · [Matching specification](docs/COHAB_MATCHING_SPEC.md) · [Evaluation](#research-and-evaluation)

## From a shortlist to a shared home

1. **Create a profile.** Verify an institutional email, set a rent range and move-in date, and answer questions about sleep, guests, chores and shared expenses. Students offering a room can add photos, rent and availability.
2. **Compare up to three roommates.** Review compatibility in both directions, look through room photos and estimate monthly costs. Save promising profiles with private notes.
3. **Talk before committing.** Mutual interest opens chat. Use the conversation checklist to discuss differences, suggest viewing times and agree on house rules. Both people must agree before Cohab reveals contact details.
4. **Coordinate after moving in.** A shared household board helps roommates track chores and bills. Cohab never handles rent, deposits or payments.

## How matching works

The [eligibility filter](backend/cohab/services/matching/eligibility.py) checks account status, blocks, city, overlapping budgets, move-in dates, mutual gender preferences and household deal-breakers. Only eligible pairs proceed to scoring.

The [scorer](backend/cohab/services/matching/scoring.py) evaluates each direction separately using each student's priorities. It combines the two scores with their harmonic mean. For example, directional scores of 90% and 60% give a combined score of 72%. A large difference between the two sides lowers the result.

Each stored match records the version of the weights used to score it. Personalization can reorder suggestions while preserving the original compatibility score. Optional language tools help with searches and explanations. The matcher runs without an external model.

## Run locally

Use **Python 3.11**, **Node.js 20.19.x or 22.12+**, npm and **PostgreSQL 16**. The included Compose file starts PostgreSQL on port 5432. You can also use an existing PostgreSQL server with a separate development database.

### 1. Prepare the database and backend

Start in the repository root. These commands use PowerShell on Windows.

```powershell
docker compose up -d db
Set-Location backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-test.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

On macOS or Linux, use the following commands instead.

```bash
docker compose up -d db
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-test.txt
test -f .env || cp .env.example .env
```

Check `DATABASE_URL` in `backend/.env` against your local database. The example matches the default Compose service. Keep `COOKIE_SECURE=False` for local HTTP. The example signing key is for development only.

### 2. Migrate and start the API

From `backend/`, with the virtual environment active, run the following against a **fresh local database**.

```bash
python -m alembic upgrade head
python -m cohab.seed
python -m cohab.demo_seed
python -m uvicorn cohab.main:app --reload
```

The first seed creates a test institution, synthetic profiles and matching weights. The demo seed prepares room seekers, hosts, chat threads and moderator access. It prints the local sign-in details. **Never run the seed commands against a live member database.**

Check [API health](http://localhost:8000/health) or browse the [API reference](http://localhost:8000/api/docs). For new registrations, the development server logs verification codes when no email provider is configured.

### 3. Start the web app

In a second terminal, start from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/) and sign in with a demo account. Vite proxies API and media requests to FastAPI on port 8000.

For later Windows sessions, [run.cmd](run.cmd) starts the local services and opens the browser. It stops existing listeners on ports 8000 and 5173, so check those ports first.

## Development and testing

| Area | Implementation |
| --- | --- |
| [Web app](frontend/src) | React 18, TypeScript, Vite, Tailwind CSS, React Router and TanStack Query |
| [API](backend/cohab/api) | FastAPI routes for accounts, listings, matching, messaging and moderation |
| [Services](backend/cohab/services) | Matching, chat, storage, safety checks and member tools |
| [Database](backend/migrations) | PostgreSQL, SQLAlchemy and Alembic migrations |
| [Research](backend/cohab/analysis) | Study analysis, calibration and reproducible experiments |

Run the backend suite from `backend/` with the virtual environment active. The API tests require a migrated, seeded test database and can modify its records.

```bash
python -m pytest -q
```

Run frontend checks from `frontend/`.

```bash
npm run lint
npm run build
```

The build type-checks the app, emits the production bundle in `frontend/dist/`, resizes bundled photographs and precompresses JavaScript and CSS. FastAPI can serve this build directly at [localhost:8000](http://localhost:8000/).

## Deployment

Build the application image from the repository root.

```bash
docker build -t cohab .
```

The [Dockerfile](Dockerfile) builds the frontend, installs the Python runtime dependencies and applies database migrations before starting Uvicorn. The container serves both the API and web app on `PORT` (default 8000). It requires a separate PostgreSQL database.

Configure runtime variables through the hosting environment. The [environment template](backend/.env.example) lists the available settings.

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string using the `postgresql+psycopg://` driver |
| `SECRET_KEY` | Stable server secret for sessions and encrypted data. Changing it without migrating existing ciphertext can make messages unreadable. |
| `COOKIE_SECURE` | Set to `True` for HTTPS deployments. |
| `SMTP_*` or `RESEND_API_KEY`, plus `OTP_SENDER_EMAIL` | Deliver verification and password-reset emails. Configure a working sender before accepting registrations. |
| `UPLOAD_DIR` or `R2_*` | Store uploads on a persistent volume or configure Cloudflare R2 for hosts with ephemeral disks. |
| `GROQ_API_KEY` and `GROQ_MODEL` | Optional server-side language features. Keep credentials out of browser builds. |
| `STUDY_ENABLED` | Set to `false` to close the research study. |

To appoint the first moderator, register the account normally and run `python -m cohab.promote_moderator someone@example.com` from `backend/` against the intended database. Replace the example address with the registered address.

## Research and evaluation

The [matching evaluation](docs/COHAB_EVALUATION.md) uses synthetic profiles to examine eligibility, score distributions and ranking behavior. Those results cannot establish how long real roommates will live together. The [human study protocol](docs/COHAB_HUMAN_STUDY.md) describes how preference and outcome evidence is collected separately.

For a small synthetic analysis, run `make reproduce-quick` from the repository root. It writes to `docs/results-quick/` without updating the database. See the [research guide](docs/COHAB_V2.md) for full experiments, optional dependencies and Windows commands.

Additional documentation covers [member features](docs/MEMBER_FEATURES.md), [product requirements](docs/COHAB_PRD.md), [engineering decisions](docs/DECISIONS.md) and the [system design](SDD/Cohab_SDD_revised.pdf).

## Project team

Developed by **Puranjyoti Bera** and **Alwin N Joseph** for the MSc Data Science programme at Christ University, under the guidance of **Dr Sathya P**.
