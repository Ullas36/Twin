import { defineConfig, devices } from "@playwright/test";

// Persona agents: each spec is one kind of person using the whole system (browser -> API -> database).
// Start order: API on 8080, web app on 3000, phone app web build on 3001. Run `pnpm build:stack` first.
const api = { NODE_ENV: "test", PORT: "8080", JWT_SECRET: "e2e-secret", WEB_URL: "http://localhost:3000",
  CORS_ORIGINS: "http://localhost:3001", PUBLIC_URL: "http://localhost:8080",
  ...(process.env.DATABASE_URL ? { DATABASE_URL: process.env.DATABASE_URL } : {}),
  ...(process.env.REDIS_URL ? { REDIS_URL: process.env.REDIS_URL } : {}) };

export default defineConfig({
  testDir: "agents",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    trace: "off",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /phone/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone/ },
  ],
  webServer: [
    { command: "node ../services/api/dist/server.js", url: "http://localhost:8080/readyz", env: api, reuseExistingServer: !process.env.CI, timeout: 30_000 },
    { command: "node scripts/serve.mjs ../apps/web/out 3000", url: "http://localhost:3000/", reuseExistingServer: !process.env.CI },
    { command: "node scripts/serve.mjs ../apps/mobile/dist-web 3001", url: "http://localhost:3001/", reuseExistingServer: !process.env.CI },
  ],
});
