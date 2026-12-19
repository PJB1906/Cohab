# Cohab

Cohab helps students find roommates who fit their budget and daily routine. Students can offer a room, look for an available room or find someone to house-hunt with. The pilot serves students at Christ University in Bengaluru.

[Open Cohab](https://cohab-wbf5.onrender.com/) · [Run locally](#run-locally) · [How matching works](#how-matching-works) · [Evaluation](#research-and-evaluation)

## Android

[Download the signed Android APK](https://cohab-wbf5.onrender.com/download) or get it from [GitHub Releases](https://github.com/PJB1906/Cohab/releases). Open the APK on Android, allow installation from your browser when prompted and tap Install. Install future releases over the existing app to keep your settings.

The Capacitor app packages the React interface locally. It needs an internet connection for sign-in, matches, photos and chat. It uses the same HTTPS API and cookie session as the web app, with a separate sign-in on the phone. Unsent text drafts stay on the device and are cleared on sign-out. The optional lock in Profile uses your device credentials or biometrics.

Every tap in the Android app gives a short vibration when system touch feedback is enabled. Turn it off under **Profile → Privacy and safety → Vibrate on tap**. The separate **Reduce motion on this device** setting controls transitions. Scrolling and swiping do not trigger app vibrations.

### Building Android releases on Windows

Use Node 22.12+, JDK 21, Android SDK 36 and Build Tools 35.0.0 and 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME`. From `frontend`, run `npm ci`, then `npm run build:android` and `npx cap sync android`. Open `frontend/android` in Android Studio or run `android\gradlew.bat -p android assembleDebug` to test a local build.

For a production release, increment both version fields in `android/app/build.gradle` and run `npm run android:release` under the signing account. The script uses the original PKCS#12 key in `%LOCALAPPDATA%\Cohab\signing` and its Windows DPAPI-protected password. Keep a separate secure backup of the key and its password. The protected password file depends on the original Windows account. Never commit these files or generate a replacement key for an update.

The release script verifies the certificate against the domain association, builds the app, checks its signature and updates `public/android-release.json`. Publish the APK and checksum from `output/android` to a GitHub release tagged `android-vX.Y.Z` before deploying the corresponding website metadata. Android updates are opt-in. The app links and API depend on the production hostname configured in the Android manifest, Capacitor configuration and native client.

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

Use **Python 3.11**, **Node.js 22.12+**, npm and **PostgreSQL 16**. The included Compose file starts PostgreSQL on port 5432. You can also use an existing PostgreSQL server with a separate development database.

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
| `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` | Backend only. Use a transactional email key and the exact verified sender address. Either nonblank value selects Brevo HTTPS exclusively. Partial or malformed configuration disables sending. |
| `SMTP_*` or `RESEND_API_KEY`, plus `OTP_SENDER_EMAIL` | Legacy alternatives when both Brevo settings are blank. SMTP takes precedence over Resend. Render Free blocks standard SMTP ports. |
| `UPLOAD_DIR` or `R2_*` | Store uploads on a persistent volume or configure Cloudflare R2 for hosts with ephemeral disks. |
| `GROQ_API_KEY` and `GROQ_MODEL` | Optional server-side language features. Keep credentials out of browser builds. |
| `STUDY_ENABLED` | Set to `false` to close the research study. |

To appoint the first moderator, register the account normally and run `python -m cohab.promote_moderator someone@example.com` from `backend/` against the intended database. Replace the example address with the registered address.

## Research and evaluation

The [matching evaluation](backend/cohab/services/matching/evaluation.py) uses synthetic profiles to examine eligibility, score distributions and ranking behavior. Those results cannot establish how long real roommates will live together. The [study API](backend/cohab/api/study.py) collects preference and outcome data separately.

For a small synthetic analysis, run `make reproduce-quick` from the repository root. On Windows, you can run the equivalent command from `backend/` with the virtual environment active.

```powershell
python -m cohab.analysis.reproduce --source dryrun-memory --quick --no-db-write --out ../docs/results-quick
```

The [analysis script](backend/cohab/analysis/reproduce.py) creates the local output folder as needed. This run leaves the database unchanged, and Git ignores the generated files.

## Project team

Developed by **Puranjyoti Bera** and **Alwin N Joseph** for the MSc Data Science programme at Christ University, under the guidance of **Dr Sathya P**.
