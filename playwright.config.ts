import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const shouldStartServer = process.env.PLAYWRIGHT_START_SERVER === "1";
const serverUrl = new URL(baseURL);
const serverHost = serverUrl.hostname;
const serverPort = serverUrl.port || (serverUrl.protocol === "https:" ? "443" : "80");
const fakeCameraVideoPath = resolve(process.cwd(), "tests/e2e/fixtures/scan-code.y4m");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  workers: 1,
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
      testMatch: /.*acceptance\.spec\.ts/,
      use: {
        ...devices["Pixel 5"],
        permissions: ["camera"],
        launchOptions: {
          args: [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            `--use-file-for-fake-video-capture=${fakeCameraVideoPath}`,
          ],
        },
        viewport: {
          width: 375,
          height: 812,
        },
      },
    },
    {
      name: "phone-visual",
      testMatch: /.*visual\.spec\.ts/,
      use: {
        ...devices["Pixel 5"],
        viewport: {
          width: 390,
          height: 812,
        },
      },
    },
    {
      name: "ipad-visual",
      testMatch: /.*visual\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: {
          width: 1024,
          height: 768,
        },
      },
    },
  ],
  ...(shouldStartServer
    ? {
        webServer: {
          command: `pnpm dev --webpack --hostname ${serverHost} --port ${serverPort}`,
          url: `${baseURL}/offline`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : {}),
});
