import { defineConfig } from '@playwright/test';

// The site is served from a subfolder, like in production and in previews.
const base = '/orghanize/preview/pr-1/';
const url = `http://localhost:4173${base}`;

// Where Playwright cannot download the browser that belongs to its version.
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL: url, launchOptions: executablePath ? { executablePath } : {} },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  // Tests the built site, the same files that are deployed.
  webServer: {
    command: `npm run preview -w @orghanize/web -- --port 4173 --strictPort --base ${base}`,
    url,
    reuseExistingServer: false,
  },
});
