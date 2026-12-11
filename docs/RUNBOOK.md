# Runbook

## API is returning 5xx
1. Check `/readyz` on the pods. If it fails, Postgres is unreachable, so go to "Database".
2. Logs: filter by `requestId` from the error body. Logs never contain task text or tokens.
3. If the errors started after a deploy, roll back with `kubectl rollout undo deploy/twin-api` or redeploy the previous Cloud Run revision.

## Database
- Connections exhausted: scale API replicas down or raise PgBouncer pool, then look for slow queries in `pg_stat_statements`.
- Failover: managed Postgres promotes the standby automatically. Pods recover once `/readyz` passes again.
- Restore: point-in-time recovery from the provider. Our target is losing at most 5 minutes of data and being back within 1 hour.

## Plans are all coming back as `source: rules`
The cloud model is down, slow, or out of quota. Users still get a first step, so this is not
a page. Check the provider status page and the API key quota. To turn the cloud model off,
remove `ANTHROPIC_API_KEY`.

## A provider's OAuth is failing
- Look for `token exchange failed` in the logs.
- Check that the client secret hasn't expired. Microsoft secrets expire, usually every 6 to 24 months, so put the date in the calendar.
- Check that the redirect URI in the provider console matches `PUBLIC_URL/v1/integrations/<provider>/callback`.

## Rotating the token encryption key
1. Add a new key ID with versioned seal format `v2` (see `src/crypto.ts`). Read both, write v2.
2. Run a background re-seal job.
3. Remove the old key.

## Data deletion request
Users can delete themselves with `DELETE /v1/me`. For a request by email, verify the
person's identity, then run the same call with an admin token. Confirm in writing within
30 days.

## Security incident
Follow `docs/SECURITY.md#incident-response`. Notify affected universities within 72 hours,
or sooner if their contract says so. In India, report to CERT-In within 6 hours of noticing.
