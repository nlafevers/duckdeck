/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { contentPacks } from './scripts/content/vite-plugin';
import { sitePackIds } from './src/packs/site-packs';

// The site is served from GitHub Pages at https://nlafevers.github.io/duckdeck/
export default defineConfig({
  base: '/duckdeck/',
  plugins: [react(), contentPacks(sitePackIds)],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
});
