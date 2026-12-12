import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { deckPlugin } from './scripts/lib/vite-deck.mjs'

/** An absolute path inside the project (Windows paths lose the URL's leading slash). */
const here = (path: string) => decodeURIComponent(new URL(`./${path}`, import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1')

// `base: './'` keeps every asset path relative, so the build works at a domain
// root (Vercel, Netlify) and under a sub-path (GitHub Pages) without changes.
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: {
    alias: {
      // Card pictures. The phone build uses copies sized for a phone screen,
      // which scripts/build-native.mjs writes to dist-native-cards/.
      '@cards': here(mode === 'native' ? 'dist-native-cards' : 'src/assets/cards'),
    },
  },
  // "native" mode is the build that goes inside the iOS and Android app: one
  // script and one stylesheet with every card, font and picture folded in, which
  // scripts/build-native.mjs then joins into a single HTML file.
  build:
    mode === 'native'
      ? {
          outDir: 'dist-native',
          copyPublicDir: false,
          cssCodeSplit: false,
          assetsInlineLimit: () => true,
          chunkSizeWarningLimit: 8000,
          rolldownOptions: { output: { codeSplitting: false } },
        }
      : undefined,
  plugins: [
    deckPlugin(),
    react(),
    // "single" and "native" builds have no service worker: one is for previews,
    // the other is stored inside the app and needs none.
    mode !== 'single' &&
      mode !== 'native' &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Lumen',
          short_name: 'Lumen',
          description: 'One idea per swipe. Facts worth your scroll.',
          theme_color: '#0e0f33',
          background_color: '#0e0f33',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '.',
          scope: '.',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // The app, fonts and every card pack are precached, so the whole deck
          // reads offline. Packs are small hashed files, so a deploy that adds
          // cards only downloads the new packs. Card images are cached as they
          // are viewed so a large image library does not bloat the install.
          globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
          // The link-preview picture is fetched by chat apps, never by the app itself.
          globIgnores: ['**/og.png'],
          // The privacy and support pages are their own documents, not the app.
          navigateFallbackDenylist: [/\/privacy(\.html)?$/, /\/support(\.html)?$/],
          runtimeCaching: [
            {
              urlPattern: /\.(?:webp|avif|jpe?g)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'card-images',
                expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 90 },
              },
            },
          ],
        },
      }),
  ],
}))
