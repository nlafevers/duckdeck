import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The site is served from GitHub Pages at https://nlafevers.github.io/duckdeck/
export default defineConfig({
  base: '/duckdeck/',
  plugins: [react()],
});
