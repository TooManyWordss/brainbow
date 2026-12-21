-- Migration 005: Server-authoritative Daily Puzzles, Quality Grades & Calibration Loop

CREATE TABLE IF NOT EXISTS daily_puzzles (
  play_date text NOT NULL CHECK (play_date ~ '^\d{4}-\d{2}-\d{2}$'),
  game_id text NOT NULL,
  level smallint NOT NULL CHECK (level >= 0 AND level <= 4),
  puzzle_id text NOT NULL UNIQUE,
  seed text NOT NULL,
  puzzle_json jsonb NOT NULL,
  gen_version text NOT NULL DEFAULT 'v2-single-round',
  grade_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  fingerprint text NOT NULL,
  item_keys text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'locked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (play_date, game_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_puzzles_date_status
  ON daily_puzzles (play_date, status);

CREATE INDEX IF NOT EXISTS idx_daily_puzzles_novelty
  ON daily_puzzles (game_id, fingerprint, play_date DESC);

CREATE INDEX IF NOT EXISTS idx_daily_puzzles_game_date
  ON daily_puzzles (game_id, play_date DESC);

CREATE TABLE IF NOT EXISTS daily_calibration (
  game_id text NOT NULL,
  level smallint NOT NULL CHECK (level >= 0 AND level <= 4),
  window_days integer NOT NULL DEFAULT 30,
  run_count integer NOT NULL DEFAULT 0,
  solve_rate real NOT NULL DEFAULT 0,
  median_sec real NOT NULL DEFAULT 0,
  avg_hints real NOT NULL DEFAULT 0,
  flagged boolean NOT NULL DEFAULT false,
  flag_reason text NOT NULL DEFAULT '',
  band_nudge real NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, level)
);

ALTER TABLE puzzle_runs
  ADD COLUMN IF NOT EXISTS puzzle_id text;

CREATE INDEX IF NOT EXISTS idx_puzzle_runs_puzzle_id
  ON puzzle_runs (puzzle_id)
  WHERE puzzle_id IS NOT NULL;
