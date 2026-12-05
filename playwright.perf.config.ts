import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./benchmarks",
  testMatch: "**/*.bench.ts",
  timeout: 180_000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  outputDir: "./test-results/performance",
  use: {
    browserName: "chromium",
    channel: process.env.PLAYWRIGHT_CHANNEL,
    baseURL: "http://127.0.0.1:5193",
    viewport: { width: 1440, height: 1000 },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 5193 --strictPort",
    url: "http://127.0.0.1:5193",
    reuseExistingServer: false,
  },
});
