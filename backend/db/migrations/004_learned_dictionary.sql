-- Migration 004: Shared online-learned dictionary words for Word Ripple & Letter Swap

CREATE TABLE IF NOT EXISTS learned_words (
  word text PRIMARY KEY CHECK (word ~ '^[A-Z]{4}$'),
  part_of_speech text NOT NULL DEFAULT 'word' CHECK (char_length(part_of_speech) <= 32),
  definition text NOT NULL DEFAULT '' CHECK (char_length(definition) <= 240),
  sources text[] NOT NULL DEFAULT ARRAY[]::text[],
  lookup_count integer NOT NULL DEFAULT 1 CHECK (lookup_count >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_learned_words_updated_at
  ON learned_words (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_learned_words_rank
  ON learned_words (lookup_count DESC, updated_at DESC);
