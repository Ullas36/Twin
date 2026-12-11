-- Twin schema v1. Apply with `pnpm --filter @twin/api migrate`.
CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS oauth_states (
  state       text PRIMARY KEY,
  user_id     text NOT NULL,
  provider    text NOT NULL,
  verifier    text NOT NULL,
  redirect    text NOT NULL,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS oauth_states_expires ON oauth_states (expires_at);

CREATE TABLE IF NOT EXISTS connections (
  user_id       text NOT NULL,
  provider      text NOT NULL,
  access_token  text NOT NULL,           -- AES-256-GCM sealed
  refresh_token text,                    -- AES-256-GCM sealed
  expires_at    timestamptz,
  meta          jsonb NOT NULL DEFAULT '{}',
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);

CREATE TABLE IF NOT EXISTS sessions (
  id          uuid PRIMARY KEY,
  user_id     text NOT NULL,
  task        text,                      -- NULL when the client is in Private mode
  started_at  timestamptz NOT NULL,
  focused_min integer NOT NULL CHECK (focused_min BETWEEN 0 AND 600),
  steps_done  integer NOT NULL DEFAULT 0,
  kind        text NOT NULL,
  grp         text,
  org_id      text
);
CREATE INDEX IF NOT EXISTS sessions_user_time ON sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS sessions_org_time  ON sessions (org_id, started_at DESC) WHERE org_id IS NOT NULL;
-- Partition sessions by month once it passes ~50M rows (see docs/SCALING.md).
