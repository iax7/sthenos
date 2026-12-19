<h1 align="center">
  <a href="https://github.com/iax7/sthenos"><img src="public/icon-192.png" alt="Sthenos" width="72" valign="middle" /></a> Sthenos
</h1>

<p align="center">
  <a href="https://github.com/iax7/sthenos"><img src="https://img.shields.io/github/stars/iax7/sthenos?style=flat&amp;label=%E2%98%85&amp;color=08C" alt="GitHub stars" /></a>
  <img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" />
  <img src="https://img.shields.io/badge/node-26-5FA04E?style=flat&amp;logo=node.js&amp;logoColor=white" alt="Node 26" />
  <img src="https://img.shields.io/badge/Vue%203-Vite-41B883?style=flat&amp;logo=vuedotjs&amp;logoColor=white" alt="Vue 3 + Vite" />
  <img src="https://img.shields.io/badge/offline--first-PWA-5A0FC8?style=flat" alt="Offline-first PWA" />
  <a href="https://iax7.github.io/sthenos/"><img src="https://img.shields.io/badge/live-site-08C?style=flat" alt="Live site" /></a>
</p>

<h2 align="center">Record the test. Watch the numbers move.</h2>

<p align="center">
  A personal fitness test tracker: one profile, a series of scored test entries,
  and a dashboard that reads the trend in plain language. Data is persisted in
  an AWS Amplify Gen 3 backend (Postgres + auth + row-level security). Existing
  local data is migrated once on first authenticated session.
</p>

<h3 align="center"><a href="#getting-started"><ins>Get started</ins></a> &nbsp;·&nbsp; <a href="https://iax7.github.io/sthenos/"><ins>Open the app →</ins></a> &nbsp;·&nbsp; <a href="CONTEXT.md"><ins>Vocabulary →</ins></a></h3>

<p align="center">
  <img src="docs/img/v3-dashboard.png" alt="Dashboard with the profile header, the progress summary, and a per-exercise performance trend chart" width="540" />
</p>

## Features

<table>
<tr>
<td width="50%" valign="middle">

### A score, not a spreadsheet

Each Test adds up to one Score: exercise points plus Cooper points. The dashboard turns it into plain words — improvement, best, fitness level.

[Scoring →](src/services/exercises.js) · [Development →](#getting-started)

</td>
<td width="50%">
  <a href="docs/img/v3-test.png"><img src="docs/img/v3-test.png" alt="Test detail with the total score, Cooper distance and level, and a card per exercise" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Progress you can see

One chart per exercise: switch between pull-ups, push-ups, squats, v-ups, burpees, Cooper laps and the total Score, and read the trend against your history.

[Chart →](src/components/HomeChart.vue)

</td>
<td width="50%">
  <a href="docs/img/v3-chart.png"><img src="docs/img/v3-chart.png" alt="Performance trend chart with metric chips and a year marker" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Works the same on a phone

The whole flow — list, detail, add, edit — is usable on a small screen, and it installs as an app.

[PWA config →](vite.config.js)

</td>
<td width="50%">
  <a href="docs/img/v3-mobile.png"><img src="docs/img/v3-mobile.png" alt="Three phone screens: dashboard, test detail and edit form" width="100%" /></a>
</td>
</tr>
</table>

**Also in the box:**

- **Backup**: export the profile and every Test as JSON, import it back, pull it from a URL, or move it to another device with a QR code.
- **Cooper test**: laps in, metres out, then a fitness level from 1 to 5 based on age and gender.
- **Version multipliers**: a pull-up counted as `negative` or `half` scores less, so an honest entry still scores.
- **Themes**: light, dark, or follow the system — per device, never inside a Backup.
- **Two languages**: English and Spanish, picked from the browser.
- **Installable PWA**: offline after the first load, with an update prompt instead of a stale build.
- **Small footprint**: Vue 3 + Vite + Tailwind, with an AWS Amplify Gen 3 backend (Postgres + auth + row-level security).
- **Tests**: unit tests with Vitest and end-to-end tests with Playwright, screenshots included.

---

## Requirements

**Node 26** and **pnpm**. `mise` pins Node 26 and pnpm for the repo. An AWS
Amplify Gen 3 backend holds the data; the app reads its URL and publishable key
from `.env` (or from Amplify's injected variables). The database schema lives in
`migrations/` and is applied by `aws amplifygen3 deploy` (or `local migration apply`
against a local stack).

## Getting started

```sh
pnpm install
pnpm dev
```

The app runs at <http://localhost:5173/sthenos/> (Vite `base` matches the GitHub
Pages path). Unauthenticated users are redirected to `/auth`.

## Environment variables

The app needs the backend URL and its publishable key. Amplify injects them into its own builds; the GitHub Pages build reads them from `.env`:

```bash
VITE_AMPLIFY_BACKEND_URL=...
VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY=...
VITE_DELETE_ACCOUNT_URL=...
```

`VITE_DELETE_ACCOUNT_URL` is the Function URL of the `functions/delete-account` Lambda
(deployed per environment with `functions/template.yaml`). It receives the user's JWT,
validates it, and deletes the Account with backend admin access.

Both are safe to publish: the key only grants `anon`, and row-level security scopes every row to its owner. Get the values from the deployment:

```bash
aws amplifygen3 backend info --env <env> --output json   # BackendUrl, PublishableKey
```

The app requires authentication and redirects unauthenticated users to `/auth`.

### Verified email (optional)

Account sign-up requires a confirmed email so that unverified accounts don't pile up. The backend's default sender is limited to 100 auth emails per AWS account, region and day, so point auth mail at a custom SMTP — [Resend](https://resend.com) is a good fit (free tier, ~100 emails/day).

1. In the [Resend](https://resend.com) dashboard create an API key (a dedicated SMTP credential works too).
2. Add the SMTP settings to `backend.auth.platform.customEmail.smtp` in `amplify.jsonc`, referencing the credential as `${env:SMTP_PASSWORD}`.
3. Store the credential per environment, then deploy:
   ```bash
   printf %s "$RESEND_API_KEY" | aws amplifygen3 var set SMTP_PASSWORD --secret --scope BACKEND --env <env>
   aws amplifygen3 deploy --env <env>
   ```

The credential lives in the environment's backend variables, never in the repo or the client. See ADR-0003.

## Build

```sh
pnpm build     # outputs to dist/
pnpm preview   # serve the production build locally
```

Pushes to `master` deploy `dist/` to GitHub Pages via
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Test and lint

```sh
pnpm test              # unit tests
pnpm test:e2e          # Playwright, chromium + mobile
pnpm lint              # oxlint (writes)
pnpm format            # oxfmt on src/
```

## Docs

- [Context](CONTEXT.md): the vocabulary — Test, Score, Improvement, Backup, Transfer.
- [Agents](AGENTS.md): architecture, data flow and conventions.
- [Issue tracker](docs/agents/issue-tracker.md) and [triage labels](docs/agents/triage-labels.md): how work is filed.
- [Screenshots](scripts/readme-screenshots.mjs): refresh the images above from seeded data.
- [ADR-0003](docs/adr/0003-adopt-amplify-gen3-backend.md): the backend choice and its constraints.

---

<p align="center">
  <sub>Sthenos is open source under the <a href="LICENSE">MIT License</a>. Built to keep one person's numbers honest.</sub>
</p>
