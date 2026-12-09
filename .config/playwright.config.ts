import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../test/e2e",
  outputDir: "../reports/playwright",
  use: { browserName: "chromium" },
});
