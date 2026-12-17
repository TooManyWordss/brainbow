-- Brainbow Production Schema (PostgreSQL 16/17 — Neon / Supabase compatible)
-- Migration 001: Initial server-authoritative schema for iOS, Android & Web

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (identity, anonymous -> Apple/Google linking, timezone, cached wallet balance)
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_provider text NOT NULL DEFAULT 'anonymous'
    CHECK (auth_provider IN ('anonymous', 'apple', 'google')),
  provider_sub text UNIQUE,
  email text,
  timezone text NOT NULL DEFAULT 'UTC',
  coin_balance integer NOT NULL DEFAULT 20 CHECK (coin_balance >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_users_provider_sub ON users (auth_provider, provider_sub) WHERE provider_sub IS NOT NULL;

-- 2. Public Profiles (leaderboard card + streak + Plus entitlement)
CREATE TABLE IF NOT EXISTS profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Player'
    CHECK (char_length(display_name) BETWEEN 1 AND 16),
  country_flag text NOT NULL DEFAULT '🌐'
    CHECK (char_length(country_flag) <= 12),
  avatar_json jsonb NOT NULL DEFAULT '{"v":3,"skin":3,"shape":"chibi","jaw":"soft","cheeks":"blush","detail":"bandaid","eyes":"chill","eyeC":0,"brows":"thick","nose":"button","mouth":"smile","facial":"none","hair":"short","hairC":2,"hat":"beret","glasses":"none","ears":"none","gearC":0,"top":"sweater","shirt":0,"bottom":"cargo","bottomC":0,"shoes":"sneakers","shoeC":0,"style":"ink","bg":0}'::jsonb,
  mind_score integer NOT NULL DEFAULT 70 CHECK (mind_score BETWEEN 70 AND 130),
  total_points bigint NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  total_solved integer NOT NULL DEFAULT 0 CHECK (total_solved >= 0),
  streak_current integer NOT NULL DEFAULT 0 CHECK (streak_current >= 0),
  streak_best integer NOT NULL DEFAULT 0 CHECK (streak_best >= 0),
  streak_last_date date,
  is_plus boolean NOT NULL DEFAULT false,
  plus_plan text CHECK (plus_plan IS NULL OR plus_plan IN ('monthly', 'annual')),
  plus_expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Global & country leaderboard indexes (only players with at least 1 solve appear on boards)
CREATE INDEX IF NOT EXISTS idx_profiles_lb_global
  ON profiles (total_points DESC, mind_score DESC, user_id)
  WHERE total_solved > 0;

CREATE INDEX IF NOT EXISTS idx_profiles_lb_country
  ON profiles (country_flag, total_points DESC, mind_score DESC, user_id)
  WHERE total_solved > 0;

-- 3. Puzzle Runs (append-only play log with idempotency key for offline-first mobile sync)
CREATE TABLE IF NOT EXISTS puzzle_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  play_date date NOT NULL,
  game_id text NOT NULL,
  difficulty smallint NOT NULL CHECK (difficulty BETWEEN 0 AND 4),
  score smallint NOT NULL CHECK (score BETWEEN 0 AND 100),
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 3),
  duration_sec integer NOT NULL DEFAULT 0 CHECK (duration_sec BETWEEN 0 AND 7200),
  hints_used smallint NOT NULL DEFAULT 0 CHECK (hints_used BETWEEN 0 AND 50),
  is_first_daily_solve boolean NOT NULL DEFAULT false,
  points_awarded smallint NOT NULL DEFAULT 0 CHECK (points_awarded BETWEEN 0 AND 100),
  gold_awarded integer NOT NULL DEFAULT 0 CHECK (gold_awarded >= 0),
  xp_awarded_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_puzzle_runs_user_date ON puzzle_runs (user_id, play_date DESC);
CREATE INDEX IF NOT EXISTS idx_puzzle_runs_weekly_lb ON puzzle_runs (created_at DESC, user_id, points_awarded);
CREATE INDEX IF NOT EXISTS idx_puzzle_runs_user_game ON puzzle_runs (user_id, game_id);

-- 4. Daily Progress (materialized per user + day + game for fast Today, Archive & heatmap)
CREATE TABLE IF NOT EXISTS daily_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  play_date date NOT NULL,
  game_id text NOT NULL,
  best_score smallint NOT NULL CHECK (best_score BETWEEN 0 AND 100),
  best_stars smallint NOT NULL CHECK (best_stars BETWEEN 1 AND 3),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts >= 1),
  paid_replays smallint NOT NULL DEFAULT 0 CHECK (paid_replays >= 0),
  total_duration_sec integer NOT NULL DEFAULT 0 CHECK (total_duration_sec >= 0),
  first_solved_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, play_date, game_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_progress_user_date ON daily_progress (user_id, play_date DESC);

-- 5. User Intelligence XP & Self-Evaluation (8 Gardner intelligences)
CREATE TABLE IF NOT EXISTS user_intel_xp (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  intel_key text NOT NULL CHECK (
    intel_key IN (
      'linguistic', 'logical', 'interpersonal', 'intrapersonal',
      'musical', 'spatial', 'naturalistic', 'kinaesthetic'
    )
  ),
  xp numeric(10, 2) NOT NULL DEFAULT 0 CHECK (xp >= 0),
  weighted_score_sum numeric(12, 2) NOT NULL DEFAULT 0 CHECK (weighted_score_sum >= 0),
  weighted_score_count numeric(10, 2) NOT NULL DEFAULT 0 CHECK (weighted_score_count >= 0),
  level smallint NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 100),
  self_eval_score smallint CHECK (self_eval_score IS NULL OR self_eval_score BETWEEN 0 AND 100),
  self_eval_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, intel_key)
);

-- 6. Wallet Ledger (append-only gold accounting; prevents cross-device coin overwrites)
CREATE TABLE IF NOT EXISTS wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  reason text NOT NULL CHECK (
    reason IN (
      'starter_grant', 'puzzle_reward', 'replay_bonus',
      'hint_spend', 'cosmetic_buy', 'iap_pack', 'refund', 'admin_adjust'
    )
  ),
  ref_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, reason, ref_id)
);

CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user_created ON wallet_ledger (user_id, created_at DESC);

-- 7. User Inventory (owned 3D avatar cosmetics)
CREATE TABLE IF NOT EXISTS user_inventory (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_key text NOT NULL CHECK (char_length(item_key) BETWEEN 3 AND 64),
  acquired_via text NOT NULL DEFAULT 'gold'
    CHECK (acquired_via IN ('gold', 'legacy', 'promo', 'starter')),
  price_paid integer NOT NULL DEFAULT 0 CHECK (price_paid >= 0),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_key)
);

-- 8. IAP Transactions (RevenueCat / StoreKit 2 / Google Play Billing)
CREATE TABLE IF NOT EXISTS iap_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store text NOT NULL CHECK (store IN ('apple', 'google', 'stripe', 'promo')),
  store_tx_id text NOT NULL UNIQUE,
  product_id text NOT NULL,
  tx_type text NOT NULL CHECK (tx_type IN ('consumable', 'subscription')),
  status text NOT NULL CHECK (
    status IN ('active', 'completed', 'cancelled', 'expired', 'refunded', 'billing_issue')
  ),
  expires_at timestamptz,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_iap_transactions_user ON iap_transactions (user_id, created_at DESC);

-- 9. Remote Content Packs (future-ready dynamic puzzle banks & remote config)
CREATE TABLE IF NOT EXISTS content_packs (
  pack_key text PRIMARY KEY,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
