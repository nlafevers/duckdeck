import { defineConfig, devices } from '@playwright/test';

const port = 4173;

// Browser tests run against the production build served by `vite preview`,
// at the same /duckdeck/ base path used on GitHub Pages.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(port)}/duckdeck/`,
    trace: 'off',
    // Tests stand in for the photos' site, which they cannot do for a service worker's requests.
    // Only the tests of offline play turn it on.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: `npm run build && npm run preview -- --port ${String(port)} --strictPort`,
      url: `http://localhost:${String(port)}/duckdeck/`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // The results service, with a database on this computer.
      command: 'npm run service:test',
      url: 'http://localhost:8787/health',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
