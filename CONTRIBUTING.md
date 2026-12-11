# Contributing

## Branches and pull requests
- `main` is protected and always deployable.
- Branch names: `feat/<name>`, `fix/<name>`, `chore/<name>`, `docs/<name>`.
- One pull request per change, small enough to review in 15 minutes. CI must be green.
- Squash-merge with a message that says what changed and why.

## Before you push
```bash
pnpm typecheck && pnpm test
```

## Rules that reviewers check
- Every API route validates input with zod and requires auth unless it is a health check or OAuth callback.
- Never log task text, window titles, OAuth codes or tokens (the logger redacts the known fields; don't add new ones).
- New third-party scopes or data fields need a line in `docs/PRIVACY.md`.
- Architecture changes need an ADR in `docs/adr/`.
- Logic shared by more than one app lives in `packages/core` with tests.

## Releases
- API and web: merge to `main` → CI builds images → deploy to staging → promote to production.
- Mobile: `eas build --profile production` then `eas submit`. JS-only fixes can ship via EAS Update.
- Desktop: `pnpm --filter @twin/desktop dist`, signed builds attached to a GitHub Release.
