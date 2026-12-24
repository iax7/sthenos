# Agent Instructions for Sthenos

Canonical guidance for any coding agent working in this repo (Copilot, Claude Code, Codex, …). `CLAUDE.md` imports this file — edit here, not there.

**All generated code, comments, commit messages, and issue/PR text must be written in English.**

## Project Overview

- **Sthenos** is a Vue 3 + Vite SPA for tracking fitness profiles and exercise test entries, backed by an AWS Amplify Gen 3 backend (Postgres + auth + row-level security). It is an auth-gated, static PWA: no custom backend, no server-side secrets. `localStorage` is only the one-off source for migrating pre-account legacy data.
- The app is structured around a single profile object plus a test list, both managed by the `useProfileStore` Pinia store.
- Installable as a PWA (`vite-plugin-pwa`, `registerType: 'autoUpdate'`); `ReloadPrompt.vue` surfaces available updates.
- Deployed to GitHub Pages at `https://iax7.github.io/sthenos/` via `.github/workflows/deploy.yml`. Vite base path is `/sthenos/`. The `VITE_ABSOLUTE_URL` env variable holds the absolute URL for the live site.
- `public/v1/` is a frozen historical artifact (the pre-Vue Bootstrap page). Never modify, refactor, style, lint or review it — ignore it in every pass.

## Architecture & Data Flow

- **Single source of truth:** All profile and test data is accessed via the `useProfileStore` Pinia store. Never mutate state directly.
- **Store** (`src/stores/`):
  - `useProfileStore.js`: `defineStore('userStore', ...)` in setup syntax. Reactive profile/test state with full CRUD, JSON import/export, remote import over HTTP, backend persistence, an offline flag with `retry()`, `refreshSession()` (re-reads the session on `visibilitychange`, because the backend SDK emits no auth-state event), and a one-time migration of legacy `localStorage` data. Also exports the standalone helpers `createTestMetric`, `migrateProfile`, `normalizeProfile`, `normalizeLegacyProfile`, `todayISO`, and `ageAtDate(dob, testDate)`.
  - Profile and tests persist under **separate** keys (`user_profile_v1`, `user_tests_v1`), deliberately independent of the remote schema. `profile_import_url` remembers the last remote import URL.
- **Composables** (`src/composables/`):
  - `useToasts.js`: Ephemeral toast notification system (`useToasts`, `toastError`).
  - `useTheme.js`: Theme preference (`light` / `dark` / `system`) in the `user_theme_v1` key. Applies `.dark` on `<html>`, syncs `color-scheme` and the `theme-color` meta tag. Kept out of the profile store on purpose so it never travels inside a Backup.
- **Views** (`src/views/`):
  - `HomeView.vue`: Dashboard — summary, chart, last test overview.
  - `TestsView.vue`: Full test history table with delete support.
  - `ProfileView.vue`: Profile creation/edit.
  - `ExerciseEdit.vue`: Add or edit a test entry.
  - `ExerciseView.vue`: Read-only detail view for a single entry.
  - `SettingsView.vue` / `InfoView.vue`: App settings and info pages.
- **Components** (`src/components/`):
  - `TestTable.vue`: Test entries table with edit/delete (used in `TestsView`).
  - `HomeChart.vue`: Chart.js metric chart (per-metric toggle, trend).
  - `DashboardSummary.vue`: Plain-language dashboard summary (improvement, best, fitness level).
  - `HomeHeader.vue`: Dashboard header with profile summary.
  - `CooperLevelDot.vue`: Visual indicator for Cooper test fitness level.
  - `ExerciseForm.vue`: Shared form fields for exercise entries.
  - `AppMenu.vue`, `AppVersion.vue`, `InstallPrompt.vue`, `ReloadPrompt.vue`: Shell components.
  - UI primitives in `components/ui/`: `BaseButton`, `BaseInput`, `AppCard`, `ExerciseMetricInput`, `ToastContainer`, `ViewContainer`, `ConfirmModal`.
- **Services** (`src/services/`) — the scoring pipeline, layered bottom-up:
  - `exerciseVersions.js`: Version multipliers per exercise (e.g. pullup `n` = 0.7) plus `COOPER_MULTIPLIERS` / `COOPER_MAX_SCORE`.
  - `cooper.js`: `toMeters(laps)` (320 m per lap) and `evaluateCooper(meters, age, genderKey)` → fitness level 1–5, from age/gender range tables.
  - `exercises.js`: `EXERCISES` metadata, `getReps`/`getVersion`, `calculatePoints`, `calculateCooperPoints`, `calculateTotalScore`, and `getTestScore(test, profile)` — the entry point most callers want.
  - `exerciseCollectionService.js`: `filterTestsByMetric`, `filterTestsByTotalScore`, `calculateStats`, `calculateDashboardSummary` — shapes `{date, value}` series for charts and a plain-language dashboard summary.
  - `chartColors.js`: Color palette for chart metrics.
  - `promptGenerator.js`: `generateLLMPrompt(profile, tests, locale)` — composes an external-LLM prompt; carries its own human-readable version labels because the app's own labels are i18n keys.
  - Scoring details worth knowing: points are rounded **only** when a version multiplier applies, and Cooper scores 0 when no laps were recorded (no points for non-participation).
- **Backend** (`src/utils/backend.js`, `src/services/backendProfileService.js`, `amplify.jsonc`, `migrations/`):
  - `backend.js` builds the Amplify Gen 3 client from `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY` (injected by Amplify) or `VITE_AMPLIFY_*` from `.env` (GitHub Pages build).
  - `backendProfileService.js` maps rows to models and back; the query builder is PostgREST, so `.from().select().eq().maybeSingle()`, `.upsert(..., { onConflict })` read like SQL.
  - `migrations/*.sql` is the only schema: applied by `aws amplifygen3 deploy`, never edited once applied. Owner-only RLS with one policy per operation and `(select auth.uid())`.
- **Routing** (`src/router/index.js`): Hash-based routing (required for GitHub Pages). Only `HomeView` is eagerly imported; every other view is a lazy chunk.
  - Route guard redirects to `/profile` unless `meta.noProfile: true`.
  - Routes: `/` (dashboard), `/tests`, `/profile`, `/settings`, `/info`, `/exercise/new`, `/exercise/:index/edit`, `/exercise/:index`, plus a catch-all `/:pathMatch(.*)*` redirecting to `/`.

## Developer Workflows

```bash
pnpm install        # Install dependencies
pnpm dev            # Start Vite dev server with hot reload
pnpm build          # Production build (outputs to dist/)
pnpm preview        # Preview production build locally
pnpm lint           # oxlint with auto-fix
pnpm format         # oxfmt formatting on src/
pnpm test           # Run Vitest unit tests
pnpm test:watch     # Vitest in watch mode
pnpm test:ui        # Vitest with browser UI
pnpm test:e2e       # Run Playwright e2e tests
pnpm test:e2e:ui    # Playwright with browser UI
pnpm test:e2e:headed  # Playwright in headed mode
```

Node version is pinned via `mise.toml` (Node 26). Package manager is pnpm.

**Unit tests** live in `src/tests/` (jsdom, setup in `src/tests/setup.js`); `tests/e2e/**` is excluded from Vitest.
**E2E tests** live in `tests/e2e/` (Playwright), run against two projects: `chromium` and `mobile` (Pixel 5). The dev server starts automatically. `visual.spec.js` holds screenshot baselines for both themes (desktop only); regenerate them with `--update-snapshots` only when a visual change is intended.

Run a single test file or a single test:

```bash
pnpm vitest src/tests/useProfileStore.test.js
pnpm vitest -t "migrates legacy age"
pnpm playwright test tests/e2e/chart.spec.js --project=chromium
```

## Data Model

```js
// localStorage key: "user_profile_v1" (legacy data migrated to the Account on sign-up)
{
  name: String,
  sex: 'M' | 'F',   // legacy `gender` is normalised to `sex` on read
  dob: String,   // ISO date: 'YYYY-MM-DD' (replaces legacy `age` field; migrated on load)
  email: String, // optional
}

// localStorage key: "user_tests_v1"
[{ date: 'YYYY-MM-DD', pullup, pushup, squats, vups, burpees, cooper }]

// Each exercise (except cooper): { reps: Number, version: String }
// cooper: Number (laps; `toMeters` converts at 320 m per lap)
// `getReps` also tolerates a bare number per exercise, for backward compatibility.

// localStorage key: "user_theme_v1" — 'light' | 'dark' | 'system' (per device, never in a Backup)
```

## Patterns & Conventions

- **State access:** use `storeToRefs` for state and plain destructuring for actions:
  ```js
  import { storeToRefs } from 'pinia'
  import { useProfileStore } from '@/stores/useProfileStore.js'

  const store = useProfileStore()
  const { profile, tests, hasProfile } = storeToRefs(store)
  const { saveProfile, appendTest } = store
  ```
- **Import/Export:** Export triggers JSON download; import replaces profile+tests after validation. Import functions return result objects (`{ ok, error }` / `{ ok, profile, isOlder }`) instead of throwing — surface failures via toasts.
- **Clear:** Removes the stored profile and tests from localStorage and redirects to `/profile`.
- **Toasts:** `import { useToasts } from '@/composables/useToasts.js'` → `pushToast('message', 'success' | 'error')`.
- **i18n:** Auto-detects browser language (English/Spanish fallback). `$t('key')` in templates; `const { t } = useI18n()` in `<script setup>`. Translations: `src/locales/en.json`, `src/locales/es.json`.
- **Tailwind CSS:** Inline utility classes; minimal use of `@apply`.
- **Theming:** Never write `bg-gray-*` / `text-gray-*` / `border-gray-*` / `bg-white`. Use the semantic tokens from `src/assets/main.css` (`page`, `surface*`, `line*`, `ink*`, `tooltip*`, and the `danger` / `success` / `warning` / `info` families); their dark values are defined once in `html.dark`. Use `dark:` variants only for one-off hues that have no token (e.g. `text-blue-600 dark:text-blue-400`). Canvas colors cannot read classes — use the `--chart-*` variables through `chartPalette()` from `src/services/chartColors.js`.
- **Mutations:** Go through store actions; never assign to store state from a component.
- **Icons:** Use `@heroicons/vue/24/outline` (e.g., `import { ArrowLeftIcon } from '@heroicons/vue/24/outline'`).
- **Build-time globals:** `__BUILD_TIME__` and `__COMMIT_SHA__` are injected by `vite.config.js` (the latter from `COMMIT_SHA` or `git rev-parse`, falling back to `'unknown'`; `pnpm deploy:preview` / `pnpm deploy:prod` set `COMMIT_SHA` on Amplify before deploying).

## Code Style

- Vue 3 SFCs with `<script setup>` only. No TypeScript — plain JavaScript (ESM), documented with JSDoc typedefs as the store and services do.
- `@` alias for `src/` imports. Named exports preferred; no default exports for stores, composables, or services.
- oxfmt: `semi: false`, `singleQuote: true`, `printWidth: 100`, `tabWidth: 2`, `trailingComma: all`; Tailwind classes are sorted automatically (`.oxfmtrc.json`).
- Keep numeric fields as numbers; normalize string inputs before save.
- Guard clauses over nested conditionals; no throwing for user-facing errors — use toasts.

## Key Files

- `src/stores/useProfileStore.js`: Single source of truth
- `amplify.jsonc`: App name, Vite deploy command, and `backend.auth` (app name, sign-in methods, trusted origins)
- `migrations/*.sql`: The whole database schema, applied on deploy
- `src/services/backendProfileService.js`: Row ↔ model mapping for profiles and tests
- `src/assets/main.css`: Theme tokens (light + `html.dark`) and `--chart-*` variables
- `src/services/exercises.js`: Scoring entry point (`getTestScore`)
- `src/router/index.js`: All routes and navigation guard
- `src/locales/en.json` + `es.json`: i18n strings
- `src/App.vue`: Mounts global containers (ToastContainer, etc.)
- `src/main.js`: Registers Pinia, router, and i18n

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `iax7/sthenos`, created and read via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles with default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.

---

For questions about conventions or missing documentation, check `README.md` and `CLAUDE.md`.
