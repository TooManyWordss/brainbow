-- Brainbow Production Schema Migration 003
-- Adds email + password authentication support, unique case-insensitive email index,
-- and email auth audit event types.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash text;

DO $$
DECLARE
  con_name text;
BEGIN
  FOR con_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE t.relname = 'users'
      AND n.nspname = current_schema()
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%auth_provider%'
  LOOP
    EXECUTE format('ALTER TABLE users DROP CONSTRAINT IF EXISTS %I', con_name);
  END LOOP;

  ALTER TABLE users
    ADD CONSTRAINT users_auth_provider_check
    CHECK (auth_provider IN ('anonymous', 'apple', 'google', 'email'));
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique
  ON users (lower(email))
  WHERE email IS NOT NULL AND deleted_at IS NULL;

DO $$
DECLARE
  con_name text;
BEGIN
  FOR con_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE t.relname = 'auth_events'
      AND n.nspname = current_schema()
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%event_type%'
  LOOP
    EXECUTE format('ALTER TABLE auth_events DROP CONSTRAINT IF EXISTS %I', con_name);
  END LOOP;

  ALTER TABLE auth_events
    ADD CONSTRAINT auth_events_event_type_check
    CHECK (
      event_type IN (
        'register_anon',
        'register_email',
        'link_email',
        'link_apple',
        'link_google',
        'login',
        'bootstrap',
        'delete_account'
      )
    );
END $$;
