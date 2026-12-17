# Publish and deploy PatchDNA

## GitHub

The release targets the public repository `SammyRyuga/patchdna` on `main`. Confirm the active account and inspect an existing repository before pushing. Preserve existing GitHub history.

```powershell
gh auth status
gh api user --jq .login
gh repo view SammyRyuga/patchdna --json url,visibility,defaultBranchRef
git ls-remote --heads origin main
```

## Run the production image locally

```powershell
docker build -t patchdna:local .
docker run --rm -p 127.0.0.1:10000:10000 patchdna:local
```

Open [the local container](http://127.0.0.1:10000/). For a credentialed container, add `--env-file .env` and explicitly pass `-e DEMO_ONLY=true -e DATABASE_URL=sqlite:////var/lib/patchdna/patchdna.db` to keep the hosted defaults. The image accepts Render’s `PORT` and binds to `0.0.0.0`.

## Deploy to Render

1. Use the repository root Dockerfile on `main`. The [Render Blueprint](https://render.com/docs/blueprint-spec) declares one free Docker web service named `patchdna`, with health checks at `/api/health`. If using the Blueprint dashboard, authorize GitHub access to the repository when prompted. [Render Docker services](https://render.com/docs/docker)
2. Configure `HINDSIGHT_API_KEY` and `GROQ_API_KEY` in the Render service’s **Environment** settings. `HINDSIGHT_BANK_ID` defaults to `patchdna-hosted` in the Blueprint. `GROQ_MODEL` defaults to `openai/gpt-oss-120b`. The browser calls the same origin under `/api`; it receives neither provider key.
3. After a successful deploy, verify the assigned Render URL, `/api/health`, and direct navigation to `/workbench`, `/memory`, and `/compare`. Run Checkout with both repair attempts, then create Billing in a fresh session. Verify that the cited memory IDs match the stored documents.

Without provider keys, the public workbench identifies the missing setup, and the deterministic synthetic verifier remains available. Deployments and free instance restarts can clear the local SQLite history. Recreate incidents using **Explore live demo** after a reset. Hindsight Cloud retains previously saved repair evidence independently of that history, so a fresh Billing investigation can still recall prior Checkout experiences. Old incident links can expire when SQLite resets. [Render free instance limits](https://render.com/docs/free)

For durable relational history, a separately authorized Render plan with a persistent disk can mount `/var/lib/patchdna`. The free Blueprint declares no disk or paid resources. [Render persistent disks](https://render.com/docs/disks)
