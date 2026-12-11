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
- Rate limits: 120 requests a minute per user, and 30 a minute on `/v1/plan`.
- Security headers come from Helmet on the API and from strict CSP and HSTS headers on the web.
- Containers run as non-root with a read-only root filesystem and all capabilities dropped.
- Dependabot runs weekly, CI on every PR, and CODEOWNERS covers `services/api` and `infra`.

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
