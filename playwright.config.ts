import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a real console and API with the seeded database:
 *   backend: pnpm db:migrate && pnpm db:seed && pnpm start:dev (OTP_DEV_CODE set)
 *   console: pnpm build && pnpm start -p 3001
 * ADMIN_URL, API_URL, E2E_ADMIN_EMAIL and E2E_OTP override the defaults.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: process.env.ADMIN_URL ?? 'http://localhost:3001',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
