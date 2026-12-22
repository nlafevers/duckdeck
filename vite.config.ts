/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import packageJson from './package.json' with { type: 'json' };
import { contentPacks } from './scripts/content/vite-plugin';
import { sitePackIds } from './src/packs/site-packs';

/** The commit that GitHub Actions builds, so that saved answers show which app they come from. */
const commit = process.env['GITHUB_SHA']?.slice(0, 7);

// The site is served from GitHub Pages at https://nlafevers.github.io/duckdeck/
export default defineConfig({
  base: '/duckdeck/',
  define: {
    __APP_VERSION__: JSON.stringify([packageJson.version, commit].filter(Boolean).join('+')),
  },
  plugins: [react(), contentPacks(sitePackIds)],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
});
