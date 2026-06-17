-- Supabase SQL schema for Sthenos
-- Run this in the Supabase SQL editor.

CREATE TYPE sex_type AS ENUM ('M', 'F');

CREATE TABLE IF NOT EXISTS profiles (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  sex        sex_type NOT NULL,
  dob        DATE NOT NULL CHECK (dob <= CURRENT_DATE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tests (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date         DATE NOT NULL,
  pullup_reps  INTEGER NOT NULL DEFAULT 0,
  pullup_ver   TEXT NOT NULL DEFAULT 'c' CHECK (pullup_ver IN ('c', 'n', 'l', 'm')),
  pushup_reps  INTEGER NOT NULL DEFAULT 0,
  pushup_ver   TEXT NOT NULL DEFAULT 'c' CHECK (pushup_ver IN ('c', 'm', 'r')),
  squat_reps   INTEGER NOT NULL DEFAULT 0,
  squat_ver    TEXT NOT NULL DEFAULT 'c' CHECK (squat_ver IN ('c')),
  vup_reps     INTEGER NOT NULL DEFAULT 0,
  vup_ver      TEXT NOT NULL DEFAULT 'c' CHECK (vup_ver IN ('c', 'm')),
  burpee_reps  INTEGER NOT NULL DEFAULT 0,
  burpee_ver   TEXT NOT NULL DEFAULT 'c' CHECK (burpee_ver IN ('c', 'sf')),
  cooper_reps  NUMERIC NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_tests_user_id ON tests(user_id);
CREATE INDEX IF NOT EXISTS idx_tests_date ON tests(date);

-- Auto-update updated_at on row modification
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_tests_updated_at
  BEFORE UPDATE ON tests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tests ENABLE ROW LEVEL SECURITY;

-- Explicit grants: deny anon, allow authenticated (scoped by RLS below)
REVOKE ALL ON profiles FROM anon, authenticated;
REVOKE ALL ON tests    FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tests    TO authenticated;

DROP POLICY IF EXISTS "Users manage own profile" ON profiles;
CREATE POLICY "Users manage own profile"
  ON profiles
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own tests" ON tests;
CREATE POLICY "Users manage own tests"
  ON tests
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
