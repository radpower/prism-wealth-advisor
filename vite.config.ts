import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const isDemoBuild = process.env.VITE_AUTO_DEMO === '1' || mode === 'demo';
  return {
  base: process.env.VITE_BASE_PATH || '/',
  // Guardrail de segurança: builds de Demo/GitHub Pages NUNCA podem incluir chaves Firebase do .env local
  define: isDemoBuild
    ? {
        'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(''),
        'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(''),
        'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(''),
        'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(''),
        'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(''),
        'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(''),
        'import.meta.env.VITE_AUTO_DEMO': JSON.stringify('1'),
      }
    : undefined,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: [
        'favicon.png',
        'prism-logo-128.png',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'sw-share-target.js',
      ],
      manifest: {
        id: './',
        name: 'Prism',
        short_name: 'Prism',
        description: 'Personal Finance, Agenda, Routine, Health & Notes in one calm, private hub.',
        theme_color: '#0A0A0D',
        background_color: '#0A0A0D',
        display: 'standalone',
        orientation: 'portrait',
        scope: './',
        start_url: './',
        lang: 'en',
        categories: ['finance', 'utilities'],
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            files: [
              {
                name: 'receipt',
                accept: [
                  'image/*',
                  'application/pdf',
                  '.pdf',
                  '.jpg',
                  '.jpeg',
                  '.png',
                  '.webp',
                  '.heic',
                ],
              },
            ],
          },
        },
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        importScripts: ['sw-share-target.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/\.well-known\//, /^\/assets\//, /^\/__\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/cdn\.simpleicons\.org\//i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'brand-logos-cache-v3',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 dias
              },
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase';
          }
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  };
});
