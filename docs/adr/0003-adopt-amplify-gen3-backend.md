# Adopt an AWS Amplify Gen 3 backend instead of Supabase

Supersedes [ADR-0001](0001-adopt-supabase-backend.md).

Sthenos needed the same three things ADR-0001 asked for: no custom backend to maintain, no server-side secrets, and a static SPA published from GitHub Pages. An Amplify Gen 3 backend provides all three — a managed Postgres with a PostgREST-compatible Data API, email/password auth, and row-level security behind a publishable key — while adding what Supabase did not: SQL migrations versioned in the repo and applied by the deploy, preview environments per branch, a managed firewall, access logs on the free plan, and point-in-time restore of production. One CLI now ships the schema and the site.

The port was small because the data layer is the same Postgres and the same PostgREST query builder; the client changed package, not shape.

## Consequences

- The database schema is now `migrations/*.sql`, applied by `aws amplifygen3 deploy`; the old hand-pasted `db/schema.sql` is gone. Schema changes are new files, never edits to an applied one.
- The app no longer works without a deployed backend. An offline or unconfigured state shows a banner + retry, as before.
- **The backend emits no auth-state event.** Supabase's `onAuthStateChange` has no counterpart here, so `App.vue` re-reads the session on `visibilitychange` through `useProfileStore().refreshSession()`. Signed-in state in another tab is therefore picked up when the tab regains focus, not instantly.
- Sign-up keeps requiring a confirmed email. The default sender is capped at 100 auth emails per AWS account, region and day; a custom SMTP via `backend.auth.platform.customEmail.smtp` (Resend) removes that cap, with the credential stored as a backend secret (`aws amplifygen3 var set ... --secret --scope BACKEND`). Still no secret in the repo or the client.
- Row-level security is one policy per operation with `(select auth.uid()) = user_id`, plus explicit grants. `user_id` is `text` (not `uuid`) and references `auth."user"(id)` with `on delete cascade`.
- On the free plan an unused backend pauses after 7 days, and resuming is a CLI command (`aws amplifygen3 backend resume`) — the dashboard button Supabase offered has no equivalent here.
- User passwords cannot be imported from Supabase (no hash import). An existing account is re-created and sets a new password through the reset flow; its rows are re-keyed to the new user id with `db query`.
- GitHub Pages stays the public host, so its origin is listed in `backend.auth.trustedOrigins` and the build reads `VITE_AMPLIFY_BACKEND_URL` / `VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY` from `.env`. Amplify's own builds get `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` instead; `src/utils/backend.js` accepts either.
