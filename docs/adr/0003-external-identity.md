# ADR-0003: Delegate identity to an IdP

**Status:** accepted, 2026-12-11

**Decision.** The API only verifies JWTs: through JWKS in production, and with an HS256 secret in development and tests. Supabase Auth handles consumers. Universities connect their SAML or OIDC SSO to the identity provider, not to us.

**Consequences.** We never store passwords. Campus SSO is a configuration task, not a code change. An outage at the identity provider blocks sign-in, but sessions already signed in keep working until their tokens expire.
