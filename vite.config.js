import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon-192.png', 'icon-512.png'],
    manifest: {
      name: 'Weihnachtsmann Tracker',
      short_name: 'Santa Tracker',
      description: 'Begleite den Weihnachtsmann auf seiner wundersamen Reise.',
      lang: 'de',
      theme_color: '#101d28',
      background_color: '#101d28',
      display: 'standalone',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      runtimeCaching: [{
        urlPattern: ({ url }) => url.origin === self.location.origin && /\/assets\/.*\.(glb|gltf|jpg|webp)$/.test(url.pathname),
        handler: 'CacheFirst',
        options: { cacheName: 'scene-assets', expiration: { maxEntries: 30, maxAgeSeconds: 30 * 24 * 60 * 60 } },
      }],
      navigateFallback: 'index.html',
    },
  })],
});
