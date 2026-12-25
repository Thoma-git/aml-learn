import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/aml-learn/`,
    // CI retries a failed test once and records that run; recording every run doubles the suite's time
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // tests run against the production build, under the same base path as GitHub Pages
    command: `pnpm exec astro preview --port ${PORT}`,
    url: `http://localhost:${PORT}/aml-learn/`,
    reuseExistingServer: !process.env.CI,
  },
});
