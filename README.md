# Sthenos – Personal Fitness Tracker

[Live Site](https://iax7.github.io/sthenos/)

Sthenos is a lightweight single-page app for tracking a fitness profile (name, sex, date of birth) and a series of exercise test entries (pull-ups, push-ups, squats, v-ups, burpees, Cooper laps).

Data is persisted in Supabase (Auth + Postgres + RLS). Existing local data is migrated once on first authenticated session.

## Technology

- Vue 3 with `<script setup>` SFCs
- Vite bundler
- Tailwind utility classes
- Supabase (`@supabase/supabase-js`)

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
      id: String, // stable Supabase row id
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

## Development

```bash
pnpm install
pnpm dev
pnpm build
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
