import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const base =
  process.env.VITE_BASE ??
  (process.env.GITHUB_ACTIONS === 'true' ? '/feuillets/' : '/')

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Feuillets — Carnets de souvenirs',
        short_name: 'Feuillets',
        description:
          'Un carnet numérique personnel, intime et esthétique, pour garder vos souvenirs, vos photos et vos voyages.',
        lang: 'fr',
        start_url: `${base}#/`,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#f3ede2',
        theme_color: '#f3ede2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        navigateFallback: `${base}index.html`,
        globPatterns: ['**/*.{js,css,html,woff,woff2,png,svg,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
})
