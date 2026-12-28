-- Migration 008: one word system for every word game.
-- Learned words of 3-15 letters, learned pairs (SNOW + DAY), and a count of what players tried that we could not confirm.
-- Safe to run while the app is live: it only widens one check and adds columns and tables.

ALTER TABLE learned_words DROP CONSTRAINT IF EXISTS learned_words_word_check;
ALTER TABLE learned_words ADD CONSTRAINT learned_words_word_check CHECK (word ~ '^[A-Z]{3,15}$');

-- rev moves when a word is added, blocked or allowed again (never on a lookup), so apps fetch only what changed.
CREATE SEQUENCE IF NOT EXISTS lexicon_rev;

ALTER TABLE learned_words
  ADD COLUMN IF NOT EXISTS confidence smallint NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'candidate', 'blocked')),
  ADD COLUMN IF NOT EXISTS rev bigint NOT NULL DEFAULT nextval('lexicon_rev');

CREATE INDEX IF NOT EXISTS idx_learned_words_rev ON learned_words (rev);

CREATE TABLE IF NOT EXISTS learned_compounds (
  a text NOT NULL CHECK (a ~ '^[A-Z]{2,12}$'),
  b text NOT NULL CHECK (b ~ '^[A-Z]{2,12}$'),
  form text NOT NULL CHECK (form IN ('open', 'closed', 'hyphen')),
  sources text[] NOT NULL DEFAULT '{}',
  confidence smallint NOT NULL DEFAULT 3,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'candidate', 'blocked')),
  rev bigint NOT NULL DEFAULT nextval('lexicon_rev'),
  lookup_count integer NOT NULL DEFAULT 1 CHECK (lookup_count >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (a, b)
);

CREATE INDEX IF NOT EXISTS idx_learned_compounds_rev ON learned_compounds (rev);

-- Holds no player ids. The nightly job trims it.
CREATE TABLE IF NOT EXISTS lexicon_misses (
  kind text NOT NULL CHECK (kind IN ('word', 'compound')),
  entry text NOT NULL CHECK (char_length(entry) <= 25),
  game_id text NOT NULL CHECK (char_length(game_id) <= 32),
  verdict text NOT NULL CHECK (verdict IN ('invalid', 'unknown')),
  score smallint NOT NULL DEFAULT 0,
  count integer NOT NULL DEFAULT 1,
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, entry, game_id)
);
