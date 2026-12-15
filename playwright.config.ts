import { defineConfig } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    channel: 'msedge',
    viewport: { width: 360, height: 812 },
    deviceScaleFactor: 3,
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
      use: {
        channel: 'msedge',
        viewport: { width: 360, height: 812 },
        deviceScaleFactor: 3,
      },
    },
    {
      name: 'mobile-light',
      dependencies: ['setup'],
      use: {
        colorScheme: 'light',
        storageState: 'e2e/.auth/photographer.auth-state.json',
      },
    },
    {
      name: 'mobile-dark',
      dependencies: ['setup'],
      use: {
        colorScheme: 'dark',
        storageState: 'e2e/.auth/photographer.auth-state.json',
      },
    },
  ],
  webServer: {
    command: 'node e2e/support/spa-server.mjs',
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
