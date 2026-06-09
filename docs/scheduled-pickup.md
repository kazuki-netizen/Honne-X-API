# Scheduled Pickup

## Rule

Honne picks 10 Signals every day between 09:00 and 22:00 JST.

Each pickup time is selected at a random minute of the day. At least 5 of those times are selected from the priority hour bands:

- 9-10 JST
- 18-22 JST

At least 1 pickup per day is marked as a high-follower pickup. That pickup asks for a public X post from an author with at least 30,000 followers.

The scheduler calls the endpoint on a recurring cadence. The function computes the selected minute-level pickup times for the current JST date, then picks due Signals for slots that have not already been published. Delayed scheduler runs can catch up multiple due slots in one invocation.

## Scheduler

Supabase Cron and GitHub Actions both call the Vercel endpoint every 5 minutes, and the endpoint decides which due slots should run. The `signal_pick_slots` table claims each date/slot before work starts, so duplicate cloud scheduler calls do not publish the same slot twice.

Supabase Cron waits up to 180 seconds for the pickup endpoint by default. The pickup flow can take longer than a simple dry run because it searches, generates artwork, writes Supabase records, uploads media, and posts to X.

Normal scheduled pickups require a cloud scheduler marker such as `scheduler=1`, the `x-honne-scheduler: 1` header, or Vercel's `vercel-cron/1.0` user agent. Local dashboard checks use `dryRun=1` and cannot consume normal slots. Test posts use `force=1` and are recorded under separate `force:*` slot labels.

The full pickup flow runs in cloud functions: search/extract, Signal insert, artwork prompt assembly, image generation, Supabase Storage persistence, and optional X mention posting.

No always-on local worker or open dashboard is required. The dashboard only displays schedules, edits config, deploys config, and triggers manual test runs.
Artwork prompts are assembled in the Vercel function and are constrained to avoid readable text, slogans, symbolic claims, UI, and recognizable people while allowing multiple visual media such as oil paint, watercolor, ink, charcoal, collage, and mixed media.

The GitHub Actions workflow also supports manual fallback through `workflow_dispatch`.

## Environment Variables

Set these in Vercel Project Settings:

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
XAI_API_KEY=
XAI_SEARCH_MODEL=grok-4-1-fast-non-reasoning
XAI_IMAGE_MODEL=grok-imagine-image
DISPLAY_LANGUAGE=Japanese
SIGNALS_PER_PICKUP=1
MAX_SEARCH_CALLS_PER_PICKUP=3
MAX_DAILY_PICKUPS=10
X_USER_ACCESS_TOKEN=
X_API_KEY=
X_API_KEY_SECRET=
X_ACCESS_TOKEN=
X_ACCESS_TOKEN_SECRET=
AUTO_REPLY_ENABLED=true
SITE_URL=
CRON_SECRET=
SCHEDULE_SALT=
```

`CRON_SECRET` is required. If it is missing in production, the API returns `401 Unauthorized` instead of allowing unauthenticated pickup requests.

For automatic mention posts, use either `X_USER_ACCESS_TOKEN` as an OAuth2 user-context token, or the OAuth 1.0a set: `X_API_KEY`, `X_API_KEY_SECRET`, `X_ACCESS_TOKEN`, and `X_ACCESS_TOKEN_SECRET`. App-only bearer tokens are not enough for posting.

Automatic mention attempts are recorded in `x_reply_logs`. Mention failures do not prevent the Signal from being published.

## URL Change

Change `SITE_URL` after the Vercel URL or custom domain is decided. The automatic reply text uses this value.
