import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  // Tests the built site, the same files that are deployed.
  webServer: {
    command: 'npm run preview -w @orghanize/web -- --port 4173 --strictPort',
    url,
    reuseExistingServer: false,
  },
});
