# Sthenos – Personal Fitness Tracker

[Live Site](https://iax7.github.io/sthenos/)

Sthenos is a lightweight single-page app for tracking a fitness profile (name, sex, date of birth) and a series of exercise test entries (pull-ups, push-ups, squats, v-ups, burpees, Cooper laps).

Data is persisted in an AWS Amplify Gen 3 backend (Postgres + auth + row-level security). Existing local data is migrated once on first authenticated session.

## Technology

- Vue 3 with `<script setup>` SFCs
- Vite bundler
- Tailwind utility classes
- Amplify Gen 3 (`@aws-amplifygen3/backend-client-js`)

## Data Model

Profile data is accessed via the `useProfileStore` composable:

```js
{
  name: String,
  sex: 'M' | 'F',   // legacy `gender` is normalised to `sex` on read
  dob: String,     // ISO date: 'YYYY-MM-DD' (replaces legacy `age` field; migrated on load)
  email: String,   // optional
  tests: [
    {
      id: String, // stable `public.tests` row id
      date: 'YYYY-MM-DD',
      pullup: { reps: Number, version: String },
      pushup: { reps: Number, version: String },
      squats: { reps: Number, version: String },
      vups: { reps: Number, version: String },
      burpees: { reps: Number, version: String },
      cooper: Number,
    },
  ],
}
```

The database schema lives in `migrations/` and is applied by `aws amplifygen3 deploy` (or `local migration apply` against a local stack).

## Development

```bash
pnpm install
pnpm dev
pnpm build
```

## Environment variables

The app needs the backend URL and its publishable key. Amplify injects them into its own builds; the GitHub Pages build reads them from `.env`:

```bash
VITE_AMPLIFY_BACKEND_URL=...
VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY=...
```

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
