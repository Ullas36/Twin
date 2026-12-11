# Architecture

```mermaid
flowchart LR
  subgraph Devices
    W[Web app<br/>Next.js]
    M[Phone app<br/>Expo]
    D[Desktop app<br/>Electron]
  end
  subgraph Core["@twin/core (runs on every device)"]
    P[Rule planner] --- S[Session state machine] --- T[Ticket + ICS parsers]
  end
  W & M & D --> Core
  D -->|localhost| O[(Ollama<br/>local model)]
  W & M & D -->|HTTPS + JWT| API[Twin API<br/>Fastify]
  API --> PG[(Postgres)]
  API -->|optional| LLM[Cloud model]
  API -->|OAuth, read-only| G[Google Calendar]
  API --> MS[Microsoft Graph]
  API --> J[Jira Cloud]
  API --> GH[GitHub]
  IdP[Identity provider<br/>Supabase / campus SSO] -->|JWKS| API
```

## Components

**@twin/core** is pure TypeScript with no runtime dependencies. Every client imports it, so
planning, session timing and parsing behave the same everywhere and work offline.

**API** is stateless. All state is in Postgres, so any number of replicas can run behind a
load balancer. It does five jobs:
1. Plan with a cloud model, falling back to rules (`POST /v1/plan`).
2. Store session summaries for sync and progress (`/v1/sessions`, `/v1/progress`).
3. Run OAuth for calendar and ticket providers and proxy read-only calls (`/v1/integrations`, `/v1/calendar/next`, `/v1/tickets/:ref`).
4. Serve group-only campus reports (`/v1/campus/summary`).
5. Honour data rights: export (`GET /v1/me/export`) and erase (`DELETE /v1/me`).

**Auth** is delegated to an identity provider. The API only verifies JWTs (JWKS in
production), so we never store passwords. Campus SSO (SAML/OIDC) plugs in at the IdP.

**Clients**
- Web: Next.js, static where possible, strict security headers and CSP.
- Mobile: Expo Router. A phone can't see other apps, so drift = leaving Twin mid-session, which schedules one gentle local notification.
- Desktop: Electron. Reads the front window on-device, keeps only work/drift, and can plan with a local Ollama model.

## Request flow: "warn me before my next meeting"
1. Client calls `GET /v1/calendar/next` with its JWT.
2. API loads the user's sealed OAuth token, refreshes it if needed, and calls Google or Microsoft for the next 24 hours.
3. API returns start times and titles only. Nothing about the events is stored.
4. Client uses `fitSession` and `shouldWarn` from core to size the session and warn 8 minutes before.

## Data model
See `services/api/migrations/`. Three tables: `oauth_states` (10-minute, single-use),
`connections` (AES-256-GCM sealed tokens), `sessions` (counts and minutes; task text is
null in Private mode).

## Decisions
See [adr/](adr/).
