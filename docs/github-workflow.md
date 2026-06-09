# GitHub Workflow

## Branches

- `main`: deployable site.
- `feature/*`: UI and dashboard changes.
- `data/*`: signal data updates and archive changes.

## Suggested Pull Request Checklist

- No API keys or `.env` files committed.
- No service role keys or personal access tokens committed.
- `node --check app.js` passes.
- `#/signals`, `#/archive`, and `#/admin` render locally.
- New Signals include hashtags.
- Internal acquisition notes are not exposed in the public UI or public API.
- Reply posts and video-dependent posts are excluded.

## Remote

```bash
git remote -v
```

Current repository: `https://github.com/kazuki-netizen/honne-web`
