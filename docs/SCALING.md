# Scaling plan

## Load model

| | Year 1 target | Stretch |
|---|---|---|
| Monthly active users | 100k | 1M |
| Weekly active | 40% | 40% |
| Sessions per weekly active user | 3.4 / week | 3.4 / week |
| Sessions per week | 136k | 1.36M |
| API calls per session | ~5 (plan, calendar, log, progress, ticket) | ~5 |
| Average API rate | ~1.1 req/s | ~11 req/s |
| Peak (10× average, exam season evenings in IST) | ~11 req/s | ~115 req/s |
| Session rows per year | ~7M | ~70M (~15 GB with indexes) |

This is a small load for one Postgres and a few API pods. The costly and slow part is the
LLM call, not the API.

## Stages

**Stage 1 (launch to ~50k MAU):** One managed Postgres (Supabase or Cloud SQL, 2 vCPU),
API and web on Cloud Run or Fly.io with 2 to 10 instances, and images from `infra/docker`.
Cost is dominated by LLM tokens.

**Stage 2 (~50k–500k MAU):**
- Add PgBouncer, a read replica for `/v1/progress` and campus reports, and Redis for rate limits across instances (`@fastify/rate-limit` supports a Redis store).
- Cache `/v1/calendar/next` per user for 5 minutes.
- Put the web app behind a CDN; most pages are static.

**Stage 3 (500k+ MAU or the first large campus contract):**
- Run on Kubernetes (`infra/k8s`) across 3 zones: HPA from 3 to 40 API pods, a PodDisruptionBudget, and rolling deploys with zero unavailable pods.
- Partition `sessions` by month and move rollups for campus reports to a nightly job.
- Data residency: India data in Mumbai, EU in Frankfurt, US in us-east, with one deployment per region and the region set by the org.

## Keeping LLM cost and latency in check
- Rules first for tickets and JEE (no model call).
- The client caches plans per task, so a re-plan of the same task makes no call.
- 8-second timeout, then fall back to rules, so a slow model never blocks a user.
- The desktop app plans with a local model through Ollama, which costs nothing per call.
- Track `twin_plans_total{source}`. If cloud usage per user grows, put a cheaper model first.

## Load testing
Before each stage change, run k6 against staging at 3× the expected peak, aiming for
p95 under 300 ms on non-LLM routes and an error rate under 0.1%.
