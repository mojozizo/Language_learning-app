import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:8000',
    headless: true,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'cd ../backend && source venv/bin/activate && python main.py',
    port: 8000,
    reuseExistingServer: true,
    timeout: 15_000,
  },
});
