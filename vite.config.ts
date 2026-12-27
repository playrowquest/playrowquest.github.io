import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Lets the page run only its own files and contact only its own address, so injected code could neither load nor
 * send anything out. Left out in development, which needs inline scripts, and for hosts that add their own.
 */
const POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ')
const contentPolicy = (): Plugin => ({
  name: 'content-policy', apply: 'build',
  transformIndexHtml: html => (process.env.HOSTED_PREVIEW ? html : html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${POLICY}" />\n    <meta name="referrer" content="no-referrer" />`)),
})

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    contentPolicy(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      workbox: { skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,woff2,mp3}'], maximumFileSizeToCacheInBytes: 4_000_000 },
      manifest: {
        name: 'RowQuest', short_name: 'RowQuest', description: 'A music-free rowing adventure', display: 'fullscreen',
        background_color: '#071a1f', theme_color: '#071a1f', start_url: './', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 5000, hookTimeout: 3000 },
})
