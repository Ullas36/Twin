# Service level objectives

| Service | SLI | Objective (28 days) | Error budget |
|---|---|---|---|
| API availability | Share of non-5xx responses, excluding `/metrics` | 99.9% | ~40 min |
| API latency (non-LLM) | p95 of `http_request_duration_seconds` | under 300 ms | |
| Plan latency | p95 of `/v1/plan` | under 3 s (the 8 s timeout falls back to rules) | |
| First step always shown | Share of `/v1/plan` returning steps | 99.99% | |
| Integrations | Share of calendar fetches without error | 99% (depends on the provider) | |

## Alerts (page on-call)
- Error budget burn rate above 14× over 1 hour (fast burn) or above 6× over 6 hours.
- `/readyz` failing on more than half of the pods for 5 minutes.
- Postgres connections above 80% of the pool for 10 minutes.

## Alerts (ticket, no page)
- `twin_plans_total{source="rules"}` share above 50% for 30 minutes, which means the cloud model is failing.
- Token refresh failures for any provider above 5% for 1 hour.
