import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const REQUIRED_ENV = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']

export default defineConfig(({ command, mode }) => {
  // A missing variable must fail the deploy, not ship a blank page.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const missing = REQUIRED_ENV.filter((name) => !env[name])
  if (command === 'build' && missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`)
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        manifest: {
          name: 'STAT. | Gestor de Flujo de Trabajo Hospitalario',
          short_name: 'STAT.',
          lang: 'es-PE',
          start_url: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#2985a3',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Only the app and its fonts. Never add a rule for Supabase: ward computers are
          // shared, and patient data must not stay on disk nor be shown out of date.
          globPatterns: ['**/*.{js,css,html,svg}'],
          cleanupOutdatedCaches: true,
          // Never hijack direct requests to static files, assets or the service worker itself.
          navigateFallbackDenylist: [/^\/assets\//, /^\/[^/?]+\.[^/]+$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\//,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'font-styles' },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\//,
              handler: 'CacheFirst',
              options: { cacheName: 'font-files', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 } },
            },
          ],
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          // Libraries change far less than the app: after a deploy browsers reuse them from cache.
          manualChunks: {
            react: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  }
})
