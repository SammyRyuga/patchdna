# PatchDNA

**The AI that remembers the fixes that failed.**

[Live deployment](https://patchdna.vercel.app/) · [Public GitHub repository](https://github.com/SammyRyuga/patchdna)

When a database pool runs out of connections, increasing capacity can buy time while a leak keeps growing. PatchDNA records the actual result of that intervention, recalls it during a later incident, and shows which prior outcomes the agent cited. A deterministic simulator then measures the candidate repair against the current fixture.

## Local setup

Install Python 3.12 or 3.13 and Node.js 22+. Run these commands from the repository root in PowerShell.

```powershell
Copy-Item .env.example .env
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173). Open [API documentation](http://127.0.0.1:8000/docs) to inspect the contracts. On macOS or Linux, use `cp .env.example .env`, `python3 -m venv .venv` and `.venv/bin/python`.

Paste your [Hindsight Cloud](https://ui.hindsight.ai/) and [Groq Console](https://console.groq.com/keys) keys into the root `.env` and restart FastAPI. Provider errors appear in the workbench. You can run the synthetic verifier manually with blank keys and inspect its actual results. Attempt retention will show a setup error and offer a retry.

| Setting | Purpose |
| --- | --- |
| `HINDSIGHT_API_KEY`, `HINDSIGHT_BASE_URL` | Hindsight Cloud credentials and API address |
| `HINDSIGHT_BANK_ID` | Prefix for separate `-demo` and `-workspace` banks |
| `GROQ_API_KEY`, `GROQ_BASE_URL`, `GROQ_MODEL` | Groq access. Default model is `openai/gpt-oss-120b`. |
| `DATABASE_URL` | SQLite URL. The default creates `patchdna.db` in the backend process working directory. |
| `FRONTEND_URL` | Exact allowed browser origin |
| `VITE_API_BASE_URL` | Browser API base. Use `/api` for local Vite and the same-origin Render deployment. |
| `DEMO_ONLY` | Restrict hosted builds to synthetic incidents |

## Run the demonstration

1. Open **Incident workbench**, select **A · Checkout connection leak**, create it and start analysis. A fresh bank is useful for a clean first run.
2. Select **Increase pool capacity** and run verification. The fixture serves eight requests, rejects sixteen, and leaves eight connections checked out. Then select **Restore connection cleanup**. It serves all 24 requests and drains the pool. Check both retention indicators and inspect the source documents in **Memory explorer**.
3. Create **B · Billing connection leak** as a new incident, preferably from a fresh browser session. Analyze with Hindsight. Inspect which checkout documents came back and which ones Groq cited. Verify the proposed repair if supported.
4. Create **C · Reporting traffic spike**. Its connections return after the burst. Inspect any checkout memory’s applicability and test **Bound request concurrency**.
5. Run **Before / after** for Billing. Compare actual diagnoses, citations, test outcomes and attempts. Both branches can reach the same result.

The CLI runs the first three scenarios against a running backend and prints the actual retention state and decision evidence. Add `--compare` to run the controlled comparison as well.

```powershell
.venv\Scripts\python.exe scripts/demo.py --compare
```

See the [redesign and browser captures](docs/redesign.md), the [incident dashboard](docs/screenshots/dashboard.png), and the [Checkout verification trace](docs/screenshots/workbench.png).

## Architecture and evidence

React, TypeScript, Vite, Tailwind, TanStack Query, Lucide and Recharts drive the UI. FastAPI, Pydantic and SQLAlchemy provide typed contracts and local SQLite history. The official `hindsight-client` SDK handles `retain`, `recall`, `reflect` and document listings. Groq returns a schema-constrained decision. A fixed Python simulator accepts an allowlisted repair ID and measures the fixture.

```mermaid
flowchart LR
    UI[React workbench] --> API[FastAPI]
    API --> DB[(SQLite incident and run history)]
    API -->|recall before diagnosis| HS[(Hindsight Cloud)]
    API -->|incident and source evidence| LLM[Groq]
    API -->|allowlisted repair ID| SIM[Pool simulator]
    SIM -->|observed outcome| API
    API -->|synchronous retain| HS
```

The same document ID is used on retention retry. Browse is based on Hindsight documents and recall is based on returned facts. The app labels context fit and filters structured citations against returned document IDs. See [architecture](ARCHITECTURE.md) and the [Hindsight Python SDK guide](https://docs.hindsight.ai/cloud/python-sdk/).

## Tests

```powershell
Push-Location backend
..\.venv\Scripts\python.exe -m pytest -q
Pop-Location
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

For a credentialed run, use `$env:RUN_DEMO_SMOKE = 'true'` and execute `pytest -m live -s` from `backend` with the project virtual environment. It creates a uniquely named Cloud demo bank and a fresh local database, prints the matching document IDs and records whatever IDs the model actually cited. Test banks are kept for verification. See the [QA report](docs/qa-report.md).

## Deployment and known limits

The Docker application is deployed on [Vercel](https://patchdna.vercel.app/) using the container runtime. Production build and FastAPI health/status/dashboard HTTP 200 responses were verified in Vercel's runtime logs. This is a synthetic demonstration deployment with ephemeral `/tmp` SQLite storage; incidents may disappear between function instances or cold starts. Real Hindsight Cloud and Groq operations remain unverified until provider API keys are configured. The Render Blueprint is retained as an optional alternative.


The Docker image builds React and serves it from FastAPI on the same origin as the API. Use **Run guided demo** to start a labeled synthetic Checkout investigation. See the [Render deployment guide](docs/deployment.md), [demo script](DEMO_SCRIPT.md), and [submission checklist](docs/submission-checklist.md).

- Verification covers three synthetic database-pool fixtures. Custom incident logs can be analyzed with Groq. They have no automated production verification.
- The public configuration accepts synthetic scenarios. The local workspace assumes a single trusted operator. Keep confidential data out of it. Basic masking covers common credential formats, and submitted logs are sent to Groq for analysis.
- Hindsight is durable across process restarts. Local history requires a persistent SQLite volume on Render. A free instance can lose its SQLite data on restart or redeploy.
- Groq output and provider availability can vary. The comparison shows actual results, including ties and provider errors.
