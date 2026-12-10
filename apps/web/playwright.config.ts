import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
    headless: true,
  },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000/rooms/join",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
