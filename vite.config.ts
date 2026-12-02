import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// Espresso, el color del header (paleta de marca)
const THEME_COLOR = '#3B2A1E';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // PWA instalable: manifest + service worker para abrir sin conexión.
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo-toldo.svg'],
        manifest: {
          name: 'StockSmart · Tu bodega en orden',
          short_name: 'StockSmart',
          description: 'Ventas, productos y cuaderno de fiados para tu bodega.',
          lang: 'es-PE',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#F6EFDF',
          theme_color: THEME_COLOR,
          icons: [
            {src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png'},
            {src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png'},
            {src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png'},
            {src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
          // La bodega 3D es solo para demos en la PC: no se guarda en el celular (Three.js pesa)
          globIgnores: ['**/bodega.html', '**/assets/bodega-*', '**/assets/three-*'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/bodega/],
          cleanupOutdatedCaches: true,
          // Las tipografías vienen de Google Fonts: se guardan la primera vez para que funcionen sin internet.
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {cacheName: 'google-fonts-css'},
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-files',
                expiration: {maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365},
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
      }),
    ],
    build: {
      rollupOptions: {
        // Dos páginas: la app y la bodega 3D de prueba (bodega.html)
        input: {
          main: path.resolve(__dirname, 'index.html'),
          bodega: path.resolve(__dirname, 'bodega.html')
        },
        output: {
          // Firebase y React en archivos aparte: cambian poco y el celular los mantiene en caché
          manualChunks: {
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            react: ['react', 'react-dom'],
            three: ['three', '@react-three/fiber']
          }
        }
      }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify; file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
