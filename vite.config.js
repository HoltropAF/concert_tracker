import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import process from 'node:process'

// The author's own site: built from the author's repository, not from someone's copy of it.
// It takes no new accounts, so nobody's data lands in the author's database.
function isAuthorsSite() {
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: slug } = process.env
  if (owner && slug) return `${owner}/${slug}`.toLowerCase() === 'holtropaf/concert_tracker'
  return process.env.OWNER_BUILD === '1'
}

export default defineConfig({
  define: { __AUTHORS_SITE__: JSON.stringify(isAuthorsSite()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'settracker',
        short_name: 'settracker',
        description: 'Your personal concert tracker',
        theme_color: '#0c0c14',
        background_color: '#0c0c14',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ]
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } }
          }
        ]
      }
    })
  ]
})
