# ADR-0004: Integrations are read-only, proxied and not stored

**Status:** accepted, 2026-12-11

**Decision.** Calendar and ticket providers use OAuth with read-only scopes. The API keeps only encrypted tokens. Event and ticket data passes through to the device and is never written to the database.

**Follow-up.** GitHub OAuth Apps only offer the broad `repo` scope for private issues. Before general availability, we'll replace it with a GitHub App that requests `issues:read` and `pull_requests:read`.
