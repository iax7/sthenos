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
  Supabase (Auth + Postgres + RLS).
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
- **Small footprint**: Vue 3 + Vite + Tailwind, with Supabase (Auth + Postgres + RLS).
- **Tests**: unit tests with Vitest and end-to-end tests with Playwright, screenshots included.

---

## Requirements

**Node 26** and **pnpm**. `mise` pins Node 26 and pnpm for the repo. Supabase
holds the data; the app reads its URL and publishable key from `.env`.

## Getting started

```sh
pnpm install
pnpm dev
```

The app runs at <http://localhost:5173/sthenos/> (Vite `base` matches the GitHub
Pages path). Unauthenticated users are redirected to `/auth`.

## Build

```sh
pnpm build     # outputs to dist/
pnpm preview   # serve the production build locally
```

## Environment variables

Create a `.env` file with:

```bash
VITE_SUPABASE_URL=...
VITE_SUPABASE_KEY=...
```

The app requires authentication and redirects unauthenticated users to `/auth`.

### Verified email (optional)

Account sign-up requires a confirmed email so that unverified accounts don't pile up. Instead of Supabase's quota-limited built-in email service, point confirmation mail at a custom SMTP — [Resend](https://resend.com) is a good fit (free tier, ~100 emails/day):

1. In the [Resend](https://resend.com) dashboard create an API key (a dedicated SMTP credential works too).
2. In the **Supabase dashboard**, open **Auth → Email → SMTP Settings** and set:
   - Host: `smtp.resend.com`
   - Port: `465` (SSL) or `587`
   - Username: `resend`
   - Password: your Resend API key
3. Keep **Confirm email** enabled in **Auth → Providers → Email**.

This is a dashboard-only step: the app code and repo hold no secret. The only env value the app needs is the publishable Supabase key above; the SMTP credential lives in the Supabase dashboard.

The app handles no secrets. See ADR-0001.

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

---

<p align="center">
  <sub>Sthenos is open source under the <a href="LICENSE">MIT License</a>. Built to keep one person's numbers honest.</sub>
</p>
