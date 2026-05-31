import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const shouldStartServer = process.env.PLAYWRIGHT_START_SERVER === "1";
const serverUrl = new URL(baseURL);
const serverHost = serverUrl.hostname;
const serverPort = serverUrl.port || (serverUrl.protocol === "https:" ? "443" : "80");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: {
    timeout: 5_000,
  },
  fullyParallel: false,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "mobile-chrome",
      use: {
        ...devices["Pixel 5"],
        viewport: {
          width: 375,
          height: 812,
        },
      },
    },
  ],
  ...(shouldStartServer
    ? {
        webServer: {
          command: `pnpm dev --hostname ${serverHost} --port ${serverPort}`,
          url: `${baseURL}/offline`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : {}),
});
