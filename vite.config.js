import { fileURLToPath, URL } from 'node:url'
import { execSync } from 'node:child_process'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { VitePWA } from 'vite-plugin-pwa'

import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'

const commitSha =
  process.env.COMMIT_SHA ||
  (() => {
    try {
      return execSync('git rev-parse --short=8 HEAD').toString().trim()
    } catch {
      return 'unknown'
    }
  })()

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app under /sthenos/; Amplify Hosting serves it at the root.
  base: process.env.VITE_BASE_PATH || '/sthenos/',
  server: {
    // Dedicated port so the origin matches backend trustedOrigins; fail instead of shifting.
    port: 5190,
    strictPort: true,
  },
  plugins: [
    vue(),
    vueDevTools(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Versioned filenames so Amplify's CDN never serves a stale worker or manifest.
      filename: `sw-${commitSha}.js`,
      manifestFilename: `manifest-${commitSha}.webmanifest`,
      includeAssets: ['favicon-new.ico', 'favicon-96x96-new.png', 'apple-touch-icon-new.png'],
      manifest: {
        name: 'Sthenos',
        short_name: 'Sthenos',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#0f172a',
        description: 'Evalúa tu rendimiento físico y progreso.',
        icons: [
          {
            src: 'icon-new-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-new.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-new-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icon-new-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        globIgnores: ['v1/**', 'sw.js'],
        navigateFallback: 'index.html',
      },
    }),
    visualizer(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
    ),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __COMMIT_SHA__: JSON.stringify(commitSha),
  },
})
