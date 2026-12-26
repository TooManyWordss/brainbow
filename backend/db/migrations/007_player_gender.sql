-- Migration 007: Player gender
-- Asked once when a player sets up their profile, always optional, and private: it is only sent back to its owner.
-- 'unsaid' = asked and rather not say, NULL = never asked. Additive only, so the previous app version keeps working.
-- Run this before deploying the app version that saves it.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('female', 'male', 'unsaid'));
