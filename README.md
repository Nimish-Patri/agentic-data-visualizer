<div align="center">

# Framespace

**Ask a question in plain English. Get back a verified SQL query and an interactive chart.**

Full-stack analytics workspace for exploring and visualizing any tabular dataset — with a self-correcting SQL agent, a read-only SQLite sandbox, custom dashboards, and view-only sharing. Currently loaded with 5 years of historical S&P 500 market data (619,040 rows) as the sample dataset.

![Python](https://img.shields.io/badge/Python-FastAPI-10B981?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19%20%2B%20Vite%208-38BDF8?style=flat-square&logo=react&logoColor=white)
![LangGraph](https://img.shields.io/badge/Agent-LangGraph-059669?style=flat-square)
![SQLite](https://img.shields.io/badge/Database-SQLite-36465C?style=flat-square&logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%204-0284C7?style=flat-square&logo=tailwindcss&logoColor=white)

</div>

---

## What It Does

Framespace turns natural-language questions about your data into real, executable SQLite queries, runs them against a locked-down read-only database, and renders the results immediately with Recharts. You can inspect or rewrite the SQL by hand, pin charts to custom dashboards, re-run queries to refresh saved data, and share boards with teammates in view-only mode.

Out of the box, the workspace ships pre-loaded with 5 years of S&P 500 price history (`backend/sp500_5yr.csv`) so you can try it immediately, and you can swap in another SQLite database or CSV dataset via environment variables (`MARKET_DB_PATH` / `CSV_PATH`) and update `backend/prompt.md` to match.

| Feature | How It Works |
| :--- | :--- |
| **Natural Language → SQL** | A 2-node LangGraph workflow drafts a SQLite query from your dataset's live schema, runs it, and automatically retries (up to 3 attempts) if SQLite returns an error. |
| **Direct SQL Editor** | Switch from the visual preview to a line-numbered SQL editor, tweak the query, and run it against the same sandbox. |
| **Read-Only Sandbox** | Every query runs on a `mode=ro` URI connection with `PRAGMA query_only`, a strict SQLite authorizer allowlist, a 2-second timeout, and a 200-row cap. |
| **Custom Dashboards** | Organize saved charts into boards with descriptions, opaque shareable IDs, one-click data refreshes, and expandable SQL drawers. |
| **View-Only Sharing** | Share any dashboard by email with users who have signed in. Recipients can inspect charts and SQL, while edits and deletes stay owner-only. |
| **Google OAuth + JWT** | Signs users in with Google OAuth 2.0, CSRF `state` verification, open-redirect protection, and 7-day `HttpOnly` HS256 JWT cookies. |
| **Dark & Light Themes** | Theme-aware UI and Recharts palettes built with Tailwind CSS v4 tokens, `sessionStorage` persistence, and zero flash on load. |

---

## Architecture

```mermaid
flowchart LR
    U["Browser (React 19 + Recharts)"] -->|"/api/* proxy"| API["FastAPI Backend"]
    API --> AUTH["Google OAuth + JWT Cookies"]
    API --> AGENT["LangGraph SQL Agent"]
    AGENT -->|"draft_sql"| LLM["LLM (Gemini OpenAI-compat)"]
    AGENT -->|"exec_sql (read-only)"| MDB[("Analytics SQLite DB<br/>(currently S&P 500)")]
    AGENT -.->|"retry on SQL error (max 3)"| AGENT
    API --> ADB[("app.db (Users, Boards, Charts, Shares)")]
```

### The SQL Agent (`backend/graph.py`)

Rather than hoping the model writes valid SQL on the first try, the agent loops until the query executes cleanly or hits the retry cap:

1. **`draft_sql`** — Loads instructions from [backend/prompt.md](backend/prompt.md) plus the cached JSON summary of the analytics database (row count, date span, entity counts, column types, and sample rows). Calls the LLM with `temperature=0.1` and `response_format={"type": "json_object"}`, validating the output against the `DraftResponse` Pydantic model.
2. **`exec_sql`** — Runs the query through `db.run_readonly_sql()`. If SQLite raises an error, the exact error message is fed back to `draft_sql` so the model can fix its own query (up to 3 total attempts). On success, it verifies `x_key` and `y_key` exist in the returned columns and falls back sensibly if needed.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router 8, Tailwind CSS 4, Recharts 3, Lucide React
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, httpx, PyJWT, python-dotenv
- **Agent Orchestration:** LangGraph (`StateGraph`) + OpenAI Python SDK pointed at Google AI Studio's OpenAI-compatible Gemini endpoint (`gemini-3.8-flash` by default)
- **Storage:** SQLite3 — a read-only analytics database (`market.db` by default) and `app.db` for users, dashboards, charts, and shares
- **Tests:** Python `unittest` + FastAPI `TestClient`

---

## Dataset & Databases

Framespace separates your read-only **analytics dataset** from its **application state**:

- **Currently loaded dataset (`market.db`):** On first startup, `init_market_db()` ingests the bundled sample CSV, `backend/sp500_5yr.csv` (619,040 rows), in batches of 10,000 into `backend/market.db`, renaming the CSV's `Name` column to `ticker` and building indexes on `(ticker, date)` and `(date)`.
- **Bringing your own dataset:** Point `MARKET_DB_PATH` at your own SQLite database (or swap `CSV_PATH` and adjust `init_market_db()` in `backend/db.py`), and update `backend/prompt.md` with any domain-specific guidance. The agent automatically reads schema metadata and sample rows from the database.

### Currently Loaded Schema (`market.db` → `prices`)

| Column | Type | Description |
| :--- | :--- | :--- |
| `date` | `TEXT` | Trading date (`YYYY-MM-DD`) |
| `open` | `REAL` | Opening price |
| `high` | `REAL` | Intraday high price |
| `low` | `REAL` | Intraday low price |
| `close` | `REAL` | Closing price |
| `volume` | `INTEGER` | Shares traded |
| `ticker` | `TEXT` | Uppercase stock symbol (e.g., `AAPL`, `MSFT`, `AAL`) |

### `app.db` — Application Tables

- **`users`** — Google account subject (`google_sub`), email, name, avatar URL
- **`dashboards`** — Opaque URL-safe `public_id`, owner `user_id`, title, description, timestamp
- **`charts`** — Linked to a dashboard and owner; stores title, `chart_type`, `x_key`, `y_key`, `sql_query`, explanation, `position` (custom display order), and a JSON snapshot of the query rows (`data_json`)
- **`dashboard_shares`** — Unique `(dashboard_id, shared_with_user_id)` pairs granting view-only access

Foreign keys are enabled (`PRAGMA foreign_keys = ON`), so deleting a dashboard cascades cleanly to all of its charts and shares.

---

## Security Built In

- **Multi-layer read-only SQL:** Rejects empty strings, multiple statements (`;`), and anything not starting with `SELECT` or `WITH`. Opens the analytics database via URI `?mode=ro`, sets `PRAGMA query_only = ON`, installs a SQLite `set_authorizer()` allowlist (`SELECT`, `READ`, `FUNCTION`, `RECURSIVE` only), aborts queries after ~2 seconds via `set_progress_handler()`, and caps output at 200 rows.
- **Opaque IDs & RBAC:** Dashboards use random 16-byte URL-safe tokens (`public_id`) instead of sequential integers. Non-owners without a share get `404` (avoiding enumeration); shared viewers get `200` on reads and `403` on every write and share-management endpoint.
- **OAuth & Redirect Hygiene:** Verifies OAuth `state` in constant time (`hmac.compare_digest`), stores sessions in `HttpOnly`, `SameSite=Lax` cookies (with configurable `Secure`), and validates post-login `next` redirect paths on both backend and frontend to block open redirects.

---

## API Reference

All routes except `/api/health`, `/api/auth/google/login`, `/api/auth/google/callback`, and `/api/auth/logout` require a valid `session` cookie.

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check (`{"ok": true}`) |
| `GET` | `/api/auth/google/login` | Public | Start Google OAuth 2.0 flow |
| `GET` | `/api/auth/google/callback` | Public | Exchange code, upsert user, set JWT cookie |
| `GET` | `/api/auth/me` | Auth | Get current user profile |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/schema` | Auth | Return cached analytics DB metadata & sample rows |
| `POST` | `/api/chat` | Auth | Run LangGraph SQL agent on conversation messages |
| `POST` | `/api/query` | Auth | Execute a read-only SQL query directly |
| `GET` | `/api/dashboards` | Auth | List owned and shared dashboards |
| `POST` | `/api/dashboards` | Auth | Create a dashboard (`201`) |
| `GET` | `/api/dashboards/{dashboard_id}` | Owner / Viewer | Fetch dashboard details and saved charts |
| `PATCH` | `/api/dashboards/{dashboard_id}` | Owner | Rename dashboard or update description |
| `DELETE` | `/api/dashboards/{dashboard_id}` | Owner | Delete dashboard and cascade charts/shares |
| `GET` | `/api/dashboards/{dashboard_id}/shares` | Owner | List users with view-only access |
| `POST` | `/api/dashboards/{dashboard_id}/shares` | Owner | Share dashboard by email (`201`) |
| `DELETE` | `/api/dashboards/{dashboard_id}/shares/{user_id}` | Owner | Revoke a user's access |
| `POST` | `/api/dashboards/{dashboard_id}/charts` | Owner | Save a chart and its row snapshot (`201`) |
| `PUT` | `/api/dashboards/{dashboard_id}/charts/order` | Owner | Reorder saved charts on a dashboard |
| `GET` | `/api/charts/{chart_id}` | Owner | Fetch a single saved chart |
| `PUT` | `/api/charts/{chart_id}` | Owner | Update a saved chart and its row snapshot |
| `DELETE` | `/api/charts/{chart_id}` | Owner | Delete a saved chart |
| `POST` | `/api/charts/{chart_id}/refresh` | Owner | Re-run the chart's SQL and save updated rows |

---

## Project Structure

```text
agentic-data-visualizer/
├── backend/
│   ├── main.py              # FastAPI app, CORS, and REST endpoints
│   ├── auth.py              # Google OAuth 2.0 + JWT cookie session auth
│   ├── graph.py             # LangGraph 2-node SQL agent with retry loop
│   ├── db.py                # SQLite init, migrations, read-only SQL & CRUD
│   ├── config.py            # Environment & path configuration
│   ├── prompt.md            # System instructions for the SQL agent
│   ├── sp500_5yr.csv        # Default sample dataset (S&P 500, 5 years)
│   ├── test_backend.py      # Automated unittest suite
│   ├── Makefile             # `make dev` shortcut
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Environment variable template
└── frontend/
    ├── index.html           # Entry HTML + theme bootstrap
    ├── vite.config.js       # Vite + React + Tailwind + /api proxy
    └── src/
        ├── App.jsx          # Router, auth bootstrap, route guards
        ├── api.js           # Fetch client for all backend endpoints
        ├── index.css        # Tailwind v4 tokens, dark/light vars, motion
        ├── pages/           # Login, Dashboards, Dashboard, Explorer, NotFound
        ├── lib/             # routes, formatters, theme context & palettes
        └── components/
            ├── layout/      # AppShell, MenuBar, Sidebar, WorkspaceLayout, ...
            ├── dashboards/  # DashboardTile, DashboardModal, ShareModal
            ├── charts/      # ChartCard, ChartPlot, ChartToolbar, SqlDrawer, ...
            ├── explorer/    # ChatPanel, SchemaPanel, PreviewPanel, SqlEditorPane
            └── ui/          # Button, Modal, ConfirmButton, CopyButton, Skeleton, ...
```

---

## Quick Start

### 1. Backend

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your credentials (see table below)
make dev
```

The API starts at `http://127.0.0.1:8000` and automatically initializes `app.db` and `market.db` (loaded with the bundled S&P 500 sample data unless configured otherwise) on startup.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies all `/api` requests to `http://127.0.0.1:8000`.

### Environment Variables (`backend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `APP_DB_PATH` | Path to application SQLite database | `backend/app.db` |
| `MARKET_DB_PATH` | Path to read-only analytics SQLite database | `backend/market.db` |
| `CSV_PATH` | Path to source CSV used to build `market.db` if missing | `backend/sp500_5yr.csv` |
| `STATIC_DIR` | Optional built frontend directory served as an SPA by FastAPI | — |
| `GEMINI_API_KEY` | Google AI Studio API key (also accepts `LLM_API_KEY`) | — |
| `LLM_BASE_URL` | OpenAI-compatible chat completions base URL | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| `LLM_MODEL` | Model name passed to the completions endpoint | `gemini-3.8-flash` |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 client ID | — |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 client secret | — |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL | `http://localhost:5173/api/auth/google/callback` |
| `SESSION_SECRET` | Long random secret used to sign HS256 JWTs | — |
| `FRONTEND_URL` | Allowed CORS origin & post-login redirect base | `http://localhost:5173` |
| `COOKIE_SECURE` | Set `true` behind HTTPS in production | `false` |

---

## Deploying to Google Cloud (~$0/month)

The repo ships with a multi-stage [Dockerfile](Dockerfile) that builds the React frontend, pre-generates the read-only analytics database (`market.db`, currently from `sp500_5yr.csv`, dropping the raw CSV from the final image), and serves both `/api/*` and the SPA from a single FastAPI container.

Because frontend and backend share one origin, `SameSite=Lax` cookies work natively and there is only one OAuth redirect URI to configure. `STATIC_DIR=/app/static` and `PORT=8080` are baked into the image, and `market.db` stays at `/app/market.db` (only `app.db` needs persistent storage at `/data`).

### Test the Container Locally

```bash
docker build -t framespace .
docker run --rm -p 8080:8080 \
  --env-file backend/.env \
  -v "$(pwd)/data:/data" \
  -e APP_DB_PATH=/data/app.db \
  framespace
```

### Option 1: Cloud Run + GCS Volume (Least Maintenance)

Stay inside the Always Free tier (`us-central1`, `us-east1`, or `us-west1`, `min-instances=0`, `max-instances=1`):

1. Create a Cloud Storage bucket in the same region for `app.db`:
   ```bash
   gcloud storage buckets create gs://YOUR_FRAMESPACE_BUCKET --location=us-central1
   ```
2. Deploy from the repo root (builds with Cloud Build):
   ```bash
   gcloud run deploy framespace \
     --source . \
     --region us-central1 \
     --allow-unauthenticated \
     --min-instances 0 \
     --max-instances 1 \
     --memory 512Mi \
     --add-volume name=appdata,type=cloud-storage,bucket=YOUR_FRAMESPACE_BUCKET \
     --add-volume-mount volume=appdata,mount-path=/data \
     --set-env-vars "COOKIE_SECURE=true,APP_DB_PATH=/data/app.db,LLM_MODEL=gemini-3.8-flash" \
     --set-env-vars "GEMINI_API_KEY=...,GOOGLE_CLIENT_ID=...,GOOGLE_CLIENT_SECRET=...,SESSION_SECRET=..."
   ```
   > For production secrets, prefer **Secret Manager** over plain `--set-env-vars`:
   > ```bash
   > --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest,SESSION_SECRET=SESSION_SECRET:latest"
   > ```
3. Grab the generated Cloud Run URL (`https://framespace-xxxx.a.run.app`), update `FRONTEND_URL` and `GOOGLE_REDIRECT_URI` on the service, and add that exact redirect URI to your OAuth client in Google Cloud Console:
   ```bash
   gcloud run services update framespace \
     --region us-central1 \
     --update-env-vars "FRONTEND_URL=https://framespace-xxxx.a.run.app,GOOGLE_REDIRECT_URI=https://framespace-xxxx.a.run.app/api/auth/google/callback"
   ```
4. Verify the deployment:
   ```bash
   curl https://framespace-xxxx.a.run.app/api/health
   # {"ok":true}
   ```

> Also set a **$3 billing budget alert** in Cloud Billing.

### Option 2: Always Free `e2-micro` VM (Native Persistent Disk)

If you'd rather keep `app.db` on a regular local disk instead of a GCS FUSE mount, run the same container on an Always Free `e2-micro` VM in `us-central1`/`us-east1`/`us-west1` behind Caddy for automatic HTTPS, mounting a host directory to `/data`:

```bash
docker run -d --name framespace --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  --env-file /opt/framespace/.env \
  -v /opt/framespace/data:/data \
  -e APP_DB_PATH=/data/app.db \
  -e COOKIE_SECURE=true \
  framespace
```

---

## Running Tests & Checks

```bash
# Backend unit & integration tests
cd backend && python3 -m unittest test_backend.py

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

`test_backend.py` uses temporary SQLite databases and verifies read-only SQL enforcement, auth gating on protected routes, dashboard CRUD and user isolation, opaque `public_id` handling, legacy database migration, open-redirect sanitization, and full sharing / revocation / cascade delete permissions.

---

## Notes

- **Chart type switching on saved dashboards:** Switching a saved chart's display type inside a dashboard card is a local preview and does not overwrite the saved chart type in the database.
- **SQLite persistence on Cloud Run:** Keep `--max-instances=1` when backing `app.db` with a GCS FUSE volume so only one container writes to the file at a time.
- **Secrets & local DBs:** `backend/.env`, `client_secret.json`, `*.db`, `.venv/`, and `.DS_Store` are gitignored.
