import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_IDENTITY_URL || 'https://localhost:44367',
    ignoreHTTPSErrors: true,
    ...(process.argv.includes('--headed') ? {
      viewport: null,
      launchOptions: { args: ['--start-maximized'] },
    } : {}),
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
});
