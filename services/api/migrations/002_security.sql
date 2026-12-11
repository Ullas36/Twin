-- 002: audit log + lock tables away from Supabase's public REST API.
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  user_id    text NOT NULL,
  action     text NOT NULL,
  target     text,
  ip         inet
);
CREATE INDEX IF NOT EXISTS audit_log_user_time ON audit_log (user_id, at DESC);

-- Row-level security on, with no policies: Supabase's anon/authenticated roles (used by its
-- auto-generated REST API) can read nothing. Only the API's own database role, which owns
-- the tables, can use them.
ALTER TABLE oauth_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE connections  ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log    ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON oauth_states, connections, sessions, audit_log, schema_migrations FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON oauth_states, connections, sessions, audit_log, schema_migrations FROM authenticated;
  END IF;
END $$;

-- Housekeeping: expired OAuth states are useless; delete them on each migration run too.
DELETE FROM oauth_states WHERE expires_at < now();
