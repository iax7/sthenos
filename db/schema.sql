-- Supabase SQL Schema for Sthenos
-- Run this in Supabase SQL Editor: https://app.supabase.com/project/_/sql

-- ============================================
-- 1. Types
-- ============================================
CREATE TYPE sex_type AS ENUM ('M', 'F');

-- ============================================
-- 2. Create profiles table
-- ============================================
-- id mirrors auth.users(id) — one profile per authenticated user
CREATE TABLE profiles (
  id         UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name       TEXT NOT NULL,
  sex        sex_type NOT NULL,
  dob        DATE NOT NULL CHECK (dob <= CURRENT_DATE),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 3. Create tests table
-- ============================================
CREATE TABLE tests (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date         DATE NOT NULL,

  pullup_reps  INTEGER NOT NULL DEFAULT 0,
  pullup_ver   TEXT    NOT NULL DEFAULT 'c' CHECK (pullup_ver IN ('c', 'n', 'l', 'm')),
  pushup_reps  INTEGER NOT NULL DEFAULT 0,
  pushup_ver   TEXT    NOT NULL DEFAULT 'c' CHECK (pushup_ver IN ('c', 'm', 'r')),
  squat_reps   INTEGER NOT NULL DEFAULT 0,
  squat_ver    TEXT    NOT NULL DEFAULT 'c' CHECK (squat_ver  IN ('c')),
  vup_reps     INTEGER NOT NULL DEFAULT 0,
  vup_ver      TEXT    NOT NULL DEFAULT 'c' CHECK (vup_ver    IN ('c', 'm')),
  burpee_reps  INTEGER NOT NULL DEFAULT 0,
  burpee_ver   TEXT    NOT NULL DEFAULT 'c' CHECK (burpee_ver IN ('c', 'sf')),
  cooper_reps  NUMERIC NOT NULL DEFAULT 0,

  UNIQUE (user_id, date)
);

-- ============================================
-- 4. Indexes
-- ============================================
CREATE INDEX idx_tests_user_id ON tests(user_id);
CREATE INDEX idx_tests_date    ON tests(date);

-- ============================================
-- 5. Enable Row Level Security (RLS)
-- ============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tests    ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 6. RLS Policies
-- ============================================
CREATE POLICY "Users manage own profile"
  ON profiles FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users manage own tests"
  ON tests FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- 7. Revoke anon access (app requires authentication)
-- ============================================
REVOKE ALL ON profiles FROM anon;
REVOKE ALL ON tests    FROM anon;

-- ============================================
-- 8. Sample data (for local testing only)
-- ============================================
-- Replace 'your-auth-uid' with your actual auth.users UUID
/*
DO $$
DECLARE
  uid UUID := '';
BEGIN

INSERT INTO profiles (id, name, sex, dob)
VALUES (uid, 'Isaías Piña', 'M', '1981-07-07');

INSERT INTO tests (user_id, date, pullup_reps, pullup_ver, pushup_reps, pushup_ver, squat_reps, squat_ver, vup_reps, vup_ver, burpee_reps, burpee_ver, cooper_reps)
VALUES
  (uid, '2023-09-05', 20, 'm', 22, 'm', 40, 'c', 40, 'm', 11, 'sf', 5.5),
  (uid, '2025-05-12',  0, 'c',  0, 'c',  0, 'c',  0, 'c',  0, 'c',  4.5),
  (uid, '2025-07-22', 17, 'n', 15, 'c', 44, 'c', 32, 'm', 15, 'sf', 5.5),
  (uid, '2025-09-30', 15, 'n', 19, 'c', 42, 'c', 20, 'm',  9, 'sf', 5.0),
  (uid, '2025-12-09', 23, 'n', 22, 'c', 43, 'c', 26, 'm', 15, 'sf', 5.5),
  (uid, '2026-03-31', 19, 'n', 21, 'c', 50, 'c', 40, 'm', 19, 'sf', 5.5);

END $$;
*/
