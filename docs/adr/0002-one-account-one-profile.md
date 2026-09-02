# One Account owns exactly one Profile

Each authenticated Account owns a single athlete Profile (`profiles.user_id` is the primary key), and every Test is scoped to that Account via row-level security (`auth.uid() = user_id`).

We chose single-profile-per-account over supporting multiple athletes per Account: it keeps the schema, the UI and the migration from `localStorage` simple, and matches the app's personal-tracker shape.

## Consequences

- The previous anonymous, single-profile model in `localStorage` collapses into an Account-owned Profile that is migrated on first login.
- If the gym/leaderboard feature ever needs several athletes under one Account, this boundary must be revisited (composite key, scoped RLS) — a hard-to-reverse change.
