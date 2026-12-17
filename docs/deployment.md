# Publish and deploy PatchDNA

## GitHub

From the repository root, sign in and check for a name collision. A 404 on the authenticated lookup confirms the name is available under the selected account. If a repository is found, inspect it and choose whether to use it before changing remotes.

```powershell
gh auth login
$owner = gh api user --jq .login
gh repo view "$owner/patchdna"
gh repo create patchdna --public --source . --remote origin --push
gh repo view --json url,visibility,defaultBranchRef
git ls-remote --heads origin main
```

## Render and Vercel

1. Import the repository as a [Render Blueprint](https://render.com/docs/blueprint-spec). The blueprint creates a free Python web service called `patchdna-api`. Set `HINDSIGHT_API_KEY` and `GROQ_API_KEY` in Render's environment settings.
2. In Vercel, import the repository with **Root Directory** set to `frontend` and **Framework** set to **Vite**. Add `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` to the Production environment and deploy. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
3. Set Render's `FRONTEND_URL` to the verified Vercel origin, such as `https://patchdna.vercel.app`. Redeploy the backend so API CORS uses that exact origin.
4. Confirm the Render `/api/health` and `/api/system/status` endpoints, open the Vercel dashboard and verify checkout retention and a fresh-session billing recall. Verify a direct link to `/workbench` also loads on Vercel.

The free service has an ephemeral filesystem. For durable incident history, upgrade to a Render plan that supports a persistent disk, mount it at `/var/data`, and set `DATABASE_URL=sqlite:////var/data/patchdna.db`. The demo bank lives in Hindsight Cloud on either plan. [Render persistent disks](https://render.com/docs/disks)

`DEMO_ONLY=true` restricts the public backend to synthetic input. Provider calls can still use quota. For workloads with private data or public traffic, add authenticated access and rate limiting before enabling custom incident intake.
