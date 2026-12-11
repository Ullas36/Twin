# Security design

## Identity and access
- Users sign in through an external identity provider (Supabase Auth, or the campus's SSO over SAML or OIDC). The API verifies JWTs against the provider's JWKS. Twin stores no passwords.
- Roles: `student` (default) and `admin` (campus staff, scoped to their `org`). Admins can only call the campus summary, which is group-only.

## Data protection
- TLS everywhere, with HSTS preload on the web app.
- OAuth tokens are sealed with AES-256-GCM (`TOKEN_KEY`, from the secret manager) before they're stored.
- OAuth `state` is random, single-use, expires after 10 minutes, and is bound to the user. Google and Microsoft also use PKCE (S256).
- Post-login redirects are allow-listed to the web origin and the `twin://` app scheme, which blocks open redirects.
- Logs redact authorization headers, OAuth codes and state, and task text.

## Application hardening
- Every request body is validated with zod. Bodies are capped at 64 KB.
- Rate limits: 120 requests a minute per client IP, and 30 a minute on `/v1/plan`. With `REDIS_URL` set the counters are shared by every API instance; if Redis is down the API fails open rather than going offline.
- Server timeouts (15 s connect, 20 s request) blunt slow-client attacks.
- CORS allows only the web app and the phone app's web build (`WEB_URL`, `CORS_ORIGINS`).
- Security headers come from Helmet on the API and from strict CSP and HSTS headers on the web.
- Containers run as non-root with a read-only root filesystem and all capabilities dropped.
- Dependabot runs weekly, CI on every PR, and CODEOWNERS covers `services/api` and `infra`.

## Database
- Supabase Postgres, reached over TLS that verifies the server certificate (`DATABASE_CA_CERT`).
- Only the API's own database user can touch Twin's tables. Row-level security is on for every table with no policies, and all rights are revoked from Supabase's `anon` and `authenticated` roles, so the public Supabase key can never read Twin data (migration `002_security.sql`, tested in CI).
- `audit_log` records account exports and deletions, integration connects and disconnects, and campus summary views: who, what, when and from which IP. It holds no task text and is kept after an account is deleted, as proof the deletion happened.
- Expired OAuth states are swept on every migration.

## Continuous checks
- **CodeQL** (security-extended queries) on every PR and weekly.
- **gitleaks** scans the full git history for committed secrets.
- **pnpm audit** fails the build on high or critical advisories in production dependencies.
- **OWASP ZAP baseline** scans the live web app weekly once `WEB_URL` is set.
- **Persona agents** (`e2e/`) prove the privacy promises on every PR: Private mode sends nothing, users can't see each other's data, forged tokens and foreign origins are refused, campus groups under 10 stay hidden, and the sites run under the production CSP with zero violations.

## Before the first campus contract
- [ ] An external penetration test
- [ ] SOC 2 Type I readiness, using Vanta or Drata
- [ ] HECVAT answers, drafted in the Campus readiness pack
- [ ] An incident response drill

## Incident response
1. Triage: decide on severity and open an incident channel.
2. Contain: rotate the affected secrets and revoke OAuth connections if tokens could be exposed.
3. Notify: tell affected institutions within 72 hours, CERT-In (India) within 6 hours, and users as the law requires.
4. Hold a post-mortem within 5 working days that doesn't blame anyone.
