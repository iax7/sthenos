# Adopt Supabase as the backend and auth-gate the app

_Superseded by [ADR-0003](0003-adopt-amplify-gen3-backend.md)._

Sthenos was a pure client-side SPA with all data in `localStorage`. We adopted Supabase (Postgres + auth + row-level security) so each authenticated Account owns its own Profile and Tests, synced across devices, while keeping the app a static SPA we can still publish to GitHub Pages — no custom backend to maintain and no server-side secrets.

This is a real trade-off: it abandons the previous "anonymous, offline, everything dumped in `localStorage`" model (documented in `AGENTS.md`) in favour of persistence and cross-device sync. The public GitHub Pages site becomes login-gated instead of anonymous.

## Consequences

- The app no longer works without a Supabase project; an offline/limited state just shows a banner + retry.
- Auth uses email + password with **confirmation emails sent via a custom SMTP (Resend)**, configured in the Supabase dashboard — not Supabase's quota-limited built-in service. The SMTP credential lives in the dashboard, never in the repo or client, so the app still handles no secrets. This keeps verified emails (no unverified-account garbage) while not needing a backend.
- Row-level security (`auth.uid() = user_id`) scopes every Profile and Test to one Account. Any future cross-athlete aggregate view (e.g. gym-wide stats or a leaderboard) can be exposed with a Postgres view owned by `postgres` (which bypasses RLS) or a `SECURITY DEFINER` function — no backend and no secrets, but only if exposing the aggregate to all authenticated athletes is intended; a coach/admin-only variant needs an explicit permission gate.
