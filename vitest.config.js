import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    // Scoring tests import the store, which builds the backend client on load;
    // these placeholders keep that import from demanding a real deployment.
    env: {
      VITE_AMPLIFY_BACKEND_URL: 'http://localhost:54321',
      VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local',
    },
    setupFiles: ['src/tests/setup.js'],
    exclude: ['tests/e2e/**', '**/node_modules/**', '.opencode/**'],
  },
})
