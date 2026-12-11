# Twin

An AI body double for focused work. Tell Twin what you're avoiding, get one tiny first
step, and a quiet companion works beside you: it checks in, holds your place when life
interrupts, warns you before your next meeting, and leaves a note so tomorrow starts easy.

Web, iOS/Android and desktop share one core, so the same planner and session logic runs
everywhere, including fully offline in Private mode.

## Repository map

| Path | What | Stack |
|---|---|---|
| `packages/core` | Planner, session state machine, ticket/calendar parsing, privacy aggregation | TypeScript, no runtime deps |
| `services/api` | Auth, planning, session sync, OAuth integrations, campus reporting | Fastify, Postgres, zod |
| `apps/web` | Marketing site and web app | Next.js (App Router) |
| `apps/mobile` | Phone app | Expo / React Native, Expo Router |
| `apps/desktop` | Desktop app with on-device drift detection and local AI | Electron, Ollama |
| `apps/prototype` | The original single-file clickable prototype | HTML |
| `e2e` | Persona agents that use the whole system end to end | Playwright |
| `infra` | Dockerfiles, Kubernetes manifests, Render Blueprint (`render.yaml`) | Docker, K8s |
| `docs` | Architecture, scaling, SLOs, runbook, security, privacy, ADRs | Markdown |

## Quick start

```bash
corepack enable && pnpm install
pnpm --filter @twin/core build
pnpm test                         # all unit tests

# API (in-memory store, no Postgres needed)
cp services/api/.env.example services/api/.env
pnpm --filter @twin/api dev       # http://localhost:8080/healthz

# Web
pnpm --filter @twin/web dev       # http://localhost:3000

# Phone (Expo Go or a dev build)
pnpm --filter @twin/mobile start

# Everything with Postgres
docker compose up --build
```

## Persona agents

Five automated people use the real system on every PR: a developer, a JEE student, a working
parent, a campus admin and a privacy reviewer. See [e2e/README.md](e2e/README.md).

```bash
pnpm --filter @twin/e2e build:stack && pnpm --filter @twin/e2e agents
```

## Going live

Twin runs in production on free tiers: Supabase (database + sign-in), Render (API),
Cloudflare Pages (web app and the phone app's web build), Upstash (Redis) and Expo EAS
(store builds). [docs/DEPLOY.md](docs/DEPLOY.md) is the step-by-step go-live guide;
[docs/SETUP.md](docs/SETUP.md) covers the OAuth apps, and `pnpm --filter @twin/api doctor`
checks the config.

## Principles

1. **The user always gets a first step.** Every AI path falls back to the on-device rule planner.
2. **Private by default.** Window titles and camera never leave the device; Private mode keeps task text local too.
3. **Group-only for institutions.** Campus reports hide any group under 10 people. There is no per-student view.
4. **Read-only integrations.** Calendar, Jira and GitHub are read with the narrowest scopes; tokens are encrypted at rest.

## Working on Twin

`main` is always deployable. Each feature goes on a `feat/<name>` branch and merges via a
pull request with green CI. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/](docs/).
