import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{apps,packages}/*/{src,test}/**/*.test.ts"],
    globalSetup: "apps/server/test/database.ts",
    testTimeout: 20_000,
    // The first run downloads the test database.
    hookTimeout: 60_000,
  },
});
