# Honne Admin Dashboard

Local-only dashboard for pickup operations and production config deployment.
It is not the production scheduler; scheduled pickups run from Supabase Cron and GitHub Actions even when the dashboard and this computer are closed.

## Start

```bash
npm run admin
```

Open:

```text
http://127.0.0.1:4174/admin.html
```

The dashboard uses `scripts/admin-server.py` as a local proxy so the browser does not need to call the production API directly.

## Secrets

`CRON_SECRET` is not committed. Provide it in one of these ways:

- Paste it into the dashboard connection field for the current browser session.
- Export `HONNE_CRON_SECRET` or `CRON_SECRET` before starting the server.
- Put it in `.env.vercel.local`, which is ignored by git.

The production API fails closed when `CRON_SECRET` is missing. Keep the same secret available to Vercel and to any cloud scheduler or local dashboard session that calls the API.

## Capabilities

- Show today's scheduled pickup slots from production `dryRun`.
- Run normal scheduled pickup checks.
- Run forced test pickups with an idempotency key.
- Display pickup response metrics.
- Edit search, selection, reply, and artwork prompt drafts.
- Edit image generation through the two prompt fields: `絵` and `画像禁止事項`.
- Manage local notes about which X posts should be picked or excluded.
- Save local prompt drafts to `.local/admin-config.json`.
- Replace `config/pick-signal-config.json` with the current dashboard settings, then commit, push, and deploy it from the dashboard.

Use `pushしてdeploy` when the current dashboard settings should replace the production pickup configuration. The standalone deploy button only redeploys the current `main` branch and does not rewrite config.
