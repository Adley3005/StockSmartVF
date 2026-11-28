import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Genera los íconos de la PWA (64, 192, 512, maskable y apple-touch) a partir del logo del toldo.
// Uso: npm run generate-pwa-assets
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#F6EFDF' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#F6EFDF' } }
  },
  images: ['public/logo-toldo.svg']
});
