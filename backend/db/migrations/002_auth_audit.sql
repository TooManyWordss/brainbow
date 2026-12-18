-- Brainbow Production Schema Migration 002
-- Adds login/session audit tracking (auth_events), platform/version metadata,
-- and server-authoritative Streak Freezes (for free + Brainbow Plus).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'web'
    CHECK (platform IN ('ios', 'android', 'web')),
  ADD COLUMN IF NOT EXISTS app_version text,
  ADD COLUMN IF NOT EXISTS streak_freezes integer NOT NULL DEFAULT 1
    CHECK (streak_freezes >= 0),
  ADD COLUMN IF NOT EXISTS streak_freeze_refill_month text;

UPDATE users
SET last_login_at = COALESCE(last_login_at, created_at),
    last_seen_at = COALESCE(last_seen_at, updated_at)
WHERE last_login_at IS NULL OR last_seen_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

-- Append-only auth & session audit log (visible directly in Neon Tables)
CREATE TABLE IF NOT EXISTS auth_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (
    event_type IN (
      'register_anon',
      'link_apple',
      'link_google',
      'login',
      'bootstrap',
      'delete_account'
    )
  ),
  platform text NOT NULL DEFAULT 'web'
    CHECK (platform IN ('ios', 'android', 'web')),
  app_version text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_events_user_created ON auth_events (user_id, created_at DESC);

-- Server-authoritative Streak Freeze history
CREATE TABLE IF NOT EXISTS streak_freeze_uses (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  frozen_date date NOT NULL,
  used_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, frozen_date)
);

CREATE INDEX IF NOT EXISTS idx_streak_freeze_uses_user ON streak_freeze_uses (user_id, frozen_date DESC);
