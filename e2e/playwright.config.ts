import { defineConfig, devices } from '@playwright/test';

const SERVER_PORT = 3101;
const WEB_PORT = 4173;

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile/ },
    {
      name: 'mobile',
      // Viewport y UA de iPhone sobre Chromium (evita instalar WebKit).
      use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' },
      testMatch: /mobile/,
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter @basta/server db:push && pnpm --filter @basta/server dev',
      url: `http://localhost:${SERVER_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(SERVER_PORT),
        CLIENT_ORIGIN: `http://localhost:${WEB_PORT}`,
        TIMING_PRESET: 'e2e',
        LOG_LEVEL: 'warn',
        DATABASE_URL: 'file:./e2e.db',
      },
    },
    {
      command: `pnpm --filter @basta/web build && pnpm --filter @basta/web exec vite preview --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { VITE_SERVER_URL: `http://localhost:${SERVER_PORT}` },
    },
  ],
});
