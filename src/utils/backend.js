import { createClient } from '@aws-amplifygen3/backend-client-js'

// Amplify Hosting sets the first pair for builds and `local run`; the GitHub Pages
// build reads the VITE_ ones from .env. Both are safe to ship: the publishable key
// only grants `anon`, and every table is scoped by row level security.
const backendUrl = import.meta.env.AMPLIFY_BACKEND_URL || import.meta.env.VITE_AMPLIFY_BACKEND_URL
const publishableKey =
  import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ||
  import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY

if (!backendUrl || !publishableKey) {
  throw new Error(
    'Missing Amplify backend configuration: define AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY (or VITE_AMPLIFY_BACKEND_URL and VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY in .env).',
  )
}

export const backend = createClient(backendUrl, publishableKey)
