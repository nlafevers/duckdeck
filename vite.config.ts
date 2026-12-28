/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import packageJson from './package.json' with { type: 'json' };
import { contentPacks } from './scripts/content/vite-plugin';
import { appIcons, manifestIcons } from './scripts/icons/vite-plugin';
import { sitePackIds } from './src/packs/site-packs';

/** The commit that GitHub Actions builds, so that saved answers show which app they come from. */
const commit = process.env['GITHUB_SHA']?.slice(0, 7);

// The site is served from GitHub Pages at https://nlafevers.github.io/duckdeck/
export default defineConfig({
  base: '/duckdeck/',
  define: {
    __APP_VERSION__: JSON.stringify([packageJson.version, commit].filter(Boolean).join('+')),
  },
  build: {
    // The licenses of the software in the app ask to come with it. The about screen links here.
    license: { fileName: 'licenses.txt' },
  },
  plugins: [
    react(),
    contentPacks(sitePackIds),
    appIcons(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/service-worker',
      filename: 'service-worker.ts',
      // The player decides when to move to a new version (D-061).
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{html,js,css,json,svg,png,txt}'],
        // Only the results service reads the first, and the second is no use without a connection.
        globIgnores: ['daily/**', 'review/**'],
      },
      manifest: {
        id: '/duckdeck/',
        name: 'DuckDeck',
        short_name: 'DuckDeck',
        description: 'Practice waterfowl identification with real photos.',
        lang: 'en',
        display: 'standalone',
        theme_color: '#2f4f3a',
        background_color: '#eef3f1',
        categories: ['education', 'games', 'sports'],
        icons: manifestIcons,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'service/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
