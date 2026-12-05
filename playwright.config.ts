import { defineConfig } from "@playwright/test";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e/tests",
  timeout: 30_000,
  retries: isCI ? 1 : 0,
  workers: 1,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: isCI ? "NODE_ENV=production node server.ts" : "npm run dev",
    port: 3000,
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
});
