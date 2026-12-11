# Going live

Twin runs in production on free tiers. This guide takes you from an empty set of accounts
to a public web app, a public phone app (in the browser right away, then in the stores),
and an API with a database. Budget about two hours the first time.

## What runs where

| Piece | Service | Free tier (Dec 2026) | Why this one |
|---|---|---|---|
| Database + sign-in | **Supabase**, region Mumbai (`ap-south-1`) | 500 MB Postgres, 50,000 monthly users, 5 GB egress. Pauses after 7 days with no activity | Postgres plus email-code sign-in in one place, close to Indian users |
| API | **Render** web service (Docker), region Singapore | 512 MB, sleeps after 15 min idle, ~1 min to wake | Runs our existing Dockerfile unchanged; Blueprint in `render.yaml` |
| Web app | **Cloudflare Pages** | Unlimited static requests, commercial use allowed | Global CDN, our own security headers via `_headers` |
| Phone app in the browser | **Cloudflare Pages** (second project) | Same | People can use Twin on their phone before store review finishes |
| Shared rate limits | **Upstash Redis** | 250 MB, ~500K commands a month | Serverless Redis, TLS, works from Render |
| Phone store builds | **Expo EAS** | Free build queue (slower priority) | Builds iOS and Android in the cloud |
| Store listings | Google Play / Apple App Store | **$25 once / $99 a year** | The only paid items; needed only for store listings |

Vercel Hobby was ruled out because its terms are non-commercial only.

**What the free tiers mean in practice:** the first request after the API has been idle
takes about a minute. The daily keep-alive job stops Supabase from pausing, not Render from
sleeping. When Twin has paying users, move the API to Render Starter ($7/month, no sleep)
and Supabase to Pro ($25/month, daily backups). Nothing in the code changes.

## The pipeline

```
push to main ──► CI (tests, persona agents, CodeQL, gitleaks, audit)
            └──► Deploy: migrate database ─► deploy API (Render hook, wait for /readyz)
                         build + deploy web app (Cloudflare Pages)
                         build + deploy phone web build (Cloudflare Pages)
                         smoke test: auth required, no dev sign-in, CSP and HSTS present
Manual: "Mobile build" workflow ─► EAS build (preview or production) ─► optional store submit
Daily:  keep-alive ping so Supabase never pauses
Weekly: OWASP ZAP scan of the live site, CodeQL
```

Each deploy step is skipped until its secrets exist, so you can set things up one at a time.

## Step 1. Supabase (database and sign-in)

1. Create a project at supabase.com. Region: **Mumbai**. Save the database password in a password manager.
2. **Project Settings → Database → Connection string → Session pooler** (port 5432). This is `DATABASE_URL`. Use the pooler: Render has no IPv6, and the direct host is IPv6 only.
3. Same page, **SSL configuration → Download certificate**. The file's contents are `DATABASE_CA_CERT`.
4. **Project Settings → API**: copy the project URL (`SUPABASE_URL`) and the `anon` public key (`SUPABASE_ANON_KEY`). The anon key is meant to be public. Twin's tables refuse it (see `docs/SECURITY.md`).
5. **Authentication → Providers → Email**: turn on email OTP (6-digit code), turn off magic links.
6. **Authentication → SMTP**: add your own SMTP sender before launch. Supabase's built-in sender has a very low hourly limit. Resend or Brevo free tiers are enough to start.
7. **Authentication → URL configuration**: set the site URL to your web URL.

The JWKS URL for the API is `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`
and the issuer is `https://<project-ref>.supabase.co/auth/v1`.

## Step 2. Upstash (Redis, optional but recommended)

Create a Redis database in region `ap-south-1` or `ap-southeast-1`, with TLS on. Copy the
`rediss://` URL. This is `REDIS_URL`. Without it each API instance counts rate limits on its own.

## Step 3. Render (API)

1. render.com → **New → Blueprint** → pick this repo. Render reads `render.yaml` and creates `twin-api`.
2. Fill in the environment variables it asks for:
   - `PUBLIC_URL`: the Render URL, e.g. `https://twin-api.onrender.com`
   - `WEB_URL`: the web app URL from step 4, e.g. `https://twin.pages.dev`
   - `CORS_ORIGINS`: the phone web build URL, e.g. `https://twin-phone.pages.dev`
   - `DATABASE_URL`, `DATABASE_CA_CERT`, `REDIS_URL` from steps 1 and 2
   - `TOKEN_KEY`: run `openssl rand -base64 32`. Never reuse it anywhere else
   - `JWT_JWKS_URL`, `JWT_ISSUER` from step 1
   - `ANTHROPIC_API_KEY`: optional. Without it the rule planner is used
   - The OAuth client IDs and secrets from `docs/SETUP.md`, when you're ready for calendar, Jira and GitHub
3. **Settings → Deploy Hook**: copy the URL. This is `RENDER_DEPLOY_HOOK_URL`. Auto-deploy is off on purpose, so the database is always migrated before new code starts.

## Step 4. Cloudflare Pages (web app and phone web build)

1. dash.cloudflare.com → **Workers & Pages → Create → Pages → Direct upload**. Create a project called `twin`, then a second one called `twin-phone`. Upload any placeholder; the pipeline replaces it.
2. **My Profile → API Tokens → Create token** with the "Cloudflare Pages: Edit" permission only. This is `CLOUDFLARE_API_TOKEN`.
3. Your account ID is on the Workers & Pages overview. This is `CLOUDFLARE_ACCOUNT_ID`.
4. Optional: add custom domains (e.g. `twin.app` and `m.twin.app`) under each project's **Custom domains** tab, then update `WEB_URL`, `CORS_ORIGINS` and the GitHub variables below.

## Step 5. GitHub secrets and variables

Repo → **Settings → Environments → New environment** called `production`. Add a required
reviewer (you) so every deploy waits for your click. Then add these to that environment.

**Secrets** (never paste these in chat or commit them):

| Name | From |
|---|---|
| `DATABASE_URL` | Supabase, step 1 |
| `DATABASE_CA_CERT` | Supabase, step 1 |
| `RENDER_DEPLOY_HOOK_URL` | Render, step 3 |
| `CLOUDFLARE_API_TOKEN` | Cloudflare, step 4 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare, step 4 |
| `EXPO_TOKEN` | expo.dev → Account settings → Access tokens (step 6) |

**Variables** (Settings → Secrets and variables → Actions → Variables; these are public values):

| Name | Example |
|---|---|
| `API_URL` | `https://twin-api.onrender.com` |
| `WEB_URL` | `https://twin.pages.dev` |
| `MOBILE_WEB_URL` | `https://twin-phone.pages.dev` |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | the anon public key |
| `CLOUDFLARE_PAGES_PROJECT` | `twin` |
| `CLOUDFLARE_MOBILE_PROJECT` | `twin-phone` |
| `EAS_PROJECT_ID` | from step 6 |

Then **Actions → Deploy → Run workflow**. The smoke test at the end confirms the API refuses
anonymous calls, dev sign-in is gone, and the security headers are live.

## Step 6. Phone app in the stores

1. Create an account at expo.dev, run `npx eas-cli init` in `apps/mobile` once, and copy the project ID into `EAS_PROJECT_ID`.
2. **Actions → Mobile build → Run workflow** with profile `preview` gives an installable Android APK and an iOS internal build to test on real phones.
3. Store listings need a Google Play developer account ($25 once) and an Apple Developer account ($99 a year). Both ask for a privacy policy URL (publish `docs/PRIVACY.md` on the site) and a data-safety form: Twin collects an email address and session counts; task text only when Private mode is off; no location, contacts or tracking.
4. Run **Mobile build** with profile `production` and `submit: true`. EAS uploads to TestFlight and the Play internal track; you promote from there.

## Step 7. Lock the repo down

In **Settings → Branches**, add a rule for `main`:
- Require a pull request, with at least one approval once there's a second person
- Require status checks: `test`, `postgres-integration`, `agents`, `codeql`, `secrets`
- Block force pushes and deletions

Also turn on **Settings → Code security → Secret scanning and push protection** (free for
public repos; for private repos it needs GitHub Advanced Security).

## After launch

- `docs/RUNBOOK.md` covers incidents. `GET /readyz` is the health check; `GET /metrics` is Prometheus.
- To rotate `TOKEN_KEY`, follow the runbook. Rotating it without re-sealing makes stored OAuth tokens unreadable, and users then reconnect.
- Supabase free has no automatic backups. Until you move to Pro, run `pg_dump` weekly to private storage.
