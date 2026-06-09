# Vercel GitHub Actions Deploy

Use this when Vercel's automatic Git integration does not deploy the latest commit.

## Required GitHub Secrets

Add these in GitHub:

`Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`

```bash
VERCEL_TOKEN=
VERCEL_ORG_ID=
VERCEL_PROJECT_ID=
```

## Where to Find Vercel IDs

Open the Vercel project:

`honne-exhibition` -> `Settings` -> `General`

Copy:

- `Project ID` into `VERCEL_PROJECT_ID`
- `Team ID` or `User ID` into `VERCEL_ORG_ID`

`VERCEL_TOKEN` is the Vercel token used for deployments.

## How It Runs

Every push to `main` runs `.github/workflows/deploy-vercel.yml`.

The workflow:

1. Pulls Vercel project settings.
2. Builds the Vercel output.
3. Deploys the prebuilt output to production.

Manual deploy:

`GitHub` -> `Actions` -> `Deploy to Vercel` -> `Run workflow`
