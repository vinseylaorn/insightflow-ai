import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: {
    baseURL: process.env.TEST_URL ?? "http://127.0.0.1:3310",
    channel: process.env.CHROME_CHANNEL || undefined,
    screenshot: "only-on-failure",
  },
});
