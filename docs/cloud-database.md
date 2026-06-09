# Cloud Database

Target: Supabase / Postgres.

Current project:

- Supabase URL: `https://kdihcusmraoilxdsreif.supabase.co`
- Public frontend config: `config.public.js`
- Schema: `db/supabase-schema.sql`
- Seed data: `db/seed.sql`

## Tables

- `signals`: public X-derived signal records.
- `works`: authored exhibition works.
- `signal_runs`: internal logs for collection/search runs.
- `voice_submissions`: form submissions from visitors.
- `published_signals`: public view used by the frontend.

## Public Data Rule

The public site reads:

- `published_signals`
- `works.consent_status = 'approved'`

Internal acquisition notes, raw search results, and collection rules stay off the public API. The base `signals` table is not selectable by the browser role.

## Applied Steps

1. Applied `db/supabase-schema.sql`.
2. Seeded the current Signals and Works with `db/seed.sql`.
3. Updated `app.js` to read from Supabase when `config.public.js` is present.
4. Kept local seed arrays as a fallback when cloud loading fails.
5. Connected the visitor submission form to `voice_submissions`.

## Secrets

Do not commit these:

```bash
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_ACCESS_TOKEN=
```

The publishable frontend key in `config.public.js` is intentionally public. Service role keys and personal access tokens must stay server-side.
