import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const url = 'http://127.0.0.1:4193';
const executablePath =
  process.env.CHROMIUM_PATH ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  workers: 2,
  use: { baseURL: url, launchOptions: { executablePath } },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 940 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: 'node scripts/preview.mjs',
    url,
    timeout: 30000,
  },
});
