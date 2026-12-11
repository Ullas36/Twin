# Persona agents

Each spec is one kind of person using the whole system: the real web app and the phone app's
web build in Chromium, talking to the real API, backed by Postgres and Redis when they're set.
The sites are served with their production `_headers`, so any Content Security Policy
violation fails the run.

| Agent | Where | What it proves |
|---|---|---|
| Developer (`developer.spec.ts`) | Web app, laptop | Sign in, AI planning through the API, steps, pause/resume, recap, ticket parsing, session sync, data export and account deletion |
| JEE student (`jee-student.phone.spec.ts`) | Phone app | JEE chapter practice, then a 3-hour mock test with no check-ins or nudges |
| Working parent (`parent.phone.spec.ts`) | Phone app | Interruption mid-session, the "I was about to" note is kept and shown in the recap |
| Campus admin (`campus-admin.spec.ts`) | API | Group totals only, groups under 10 show no numbers, students get 403, other universities see nothing |
| Privacy reviewer (`privacy.spec.ts`) | Web app + API | Private mode makes zero network calls, strict headers, forged tokens and foreign origins refused, users isolated, oversized input rejected |

## Run locally

```bash
pnpm --filter @twin/e2e build:stack        # builds API, static web app and phone web build
# optional, for the full stack: export DATABASE_URL=... REDIS_URL=... and run the API migrations
pnpm --filter @twin/e2e agents
```

Without `DATABASE_URL` the API uses its in-memory store. Use `CHROME_PATH` to point at a local
Chrome if Playwright's browser isn't installed.
