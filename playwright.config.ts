import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/database.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // Every test runs a server and a browser of its own, which take a lot of memory.
  workers: 2,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // It would answer from its cache, and hide the requests from the tests.
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", testIgnore: "phone.spec.ts", use: devices["Desktop Chrome"] },
    { name: "phone", testMatch: "phone.spec.ts", use: devices["Pixel 7"] },
  ],
});
