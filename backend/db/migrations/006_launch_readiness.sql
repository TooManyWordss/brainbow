-- Migration 006: Launch readiness
-- Tester accounts, password reset, linked sign-ins, verified rank points, crash reports and usage counts.
-- Additive only: every column has a default, so the previous app version keeps working while this rolls out.

-- 1. Accounts -----------------------------------------------------------------------------------------
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_tester boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  -- sessions signed before this moment are refused (set by a password reset)
  ADD COLUMN IF NOT EXISTS tokens_valid_after timestamptz;

-- One player can sign in with Google, Apple and email; users.auth_provider keeps the latest one for display
CREATE TABLE IF NOT EXISTS user_identities (
  provider text NOT NULL CHECK (provider IN ('apple', 'google')),
  provider_sub text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, provider_sub)
);
CREATE INDEX IF NOT EXISTS idx_user_identities_user ON user_identities (user_id);

INSERT INTO user_identities (provider, provider_sub, user_id, email)
SELECT auth_provider, provider_sub, id, email
FROM users
WHERE auth_provider IN ('apple', 'google') AND provider_sub IS NOT NULL AND deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Only a keyed hash of each code is stored
CREATE TABLE IF NOT EXISTS password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  attempts smallint NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id, created_at DESC);

ALTER TABLE auth_events DROP CONSTRAINT IF EXISTS auth_events_event_type_check;
ALTER TABLE auth_events
  ADD CONSTRAINT auth_events_event_type_check
  CHECK (
    event_type IN (
      'register_anon', 'register_email', 'link_email', 'link_apple', 'link_google',
      'login', 'bootstrap', 'delete_account', 'password_reset'
    )
  );

-- 2. Verified ranks -----------------------------------------------------------------------------------
-- total_points stays the player's own total; rank_points only counts plays the server saw start.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS rank_points bigint NOT NULL DEFAULT 0 CHECK (rank_points >= 0),
  ADD COLUMN IF NOT EXISTS rank_hidden boolean NOT NULL DEFAULT false;

ALTER TABLE puzzle_runs
  ADD COLUMN IF NOT EXISTS rank_points smallint NOT NULL DEFAULT 0 CHECK (rank_points BETWEEN 0 AND 100);

ALTER TABLE daily_progress
  ADD COLUMN IF NOT EXISTS rank_score smallint NOT NULL DEFAULT 0 CHECK (rank_score BETWEEN 0 AND 100);

-- everything earned before this migration is kept
UPDATE profiles SET rank_points = total_points WHERE rank_points = 0 AND total_points > 0;
UPDATE puzzle_runs SET rank_points = points_awarded WHERE rank_points = 0 AND points_awarded > 0;
UPDATE daily_progress SET rank_score = best_score WHERE rank_score = 0 AND best_score > 0 AND game_id <> '_time';

CREATE INDEX IF NOT EXISTS idx_profiles_rank_global
  ON profiles (rank_points DESC, mind_score DESC, user_id)
  WHERE rank_points > 0 AND NOT rank_hidden;
CREATE INDEX IF NOT EXISTS idx_profiles_rank_country
  ON profiles (country_flag, rank_points DESC, mind_score DESC, user_id)
  WHERE rank_points > 0 AND NOT rank_hidden;

-- One row per puzzle opened while online. A finished play must point at its own start, once.
CREATE TABLE IF NOT EXISTS play_starts (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  play_date date NOT NULL,
  game_id text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_play_starts_user ON play_starts (user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_play_starts_started ON play_starts (started_at);

-- 3. Crash reports & usage counts (no personal data, no third party) ------------------------------------
CREATE TABLE IF NOT EXISTS app_errors (
  fingerprint text PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('web', 'api')),
  message text NOT NULL,
  stack text NOT NULL DEFAULT '',
  place text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT 'web',
  app_version text,
  count integer NOT NULL DEFAULT 1,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_app_errors_last_seen ON app_errors (last_seen DESC);

CREATE TABLE IF NOT EXISTS usage_daily (
  day date NOT NULL,
  event text NOT NULL,
  detail text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT 'web',
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, detail, platform)
);
