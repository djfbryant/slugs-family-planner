import { defineConfig, devices } from "@playwright/test";

const e2ePort = process.env.E2E_PORT ?? "3000";
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command:
      `E2E_AUTH_ADAPTER=enabled E2E_DASHBOARD_NOW=2026-06-21T10:00:00.000Z FAMILY_PLANNER_FEED_YOU_URL=${baseURL}/api/e2e/ical/you FAMILY_PLANNER_FEED_WIFE_URL=${baseURL}/api/e2e/ical/wife FAMILY_PLANNER_FEED_DAUGHTER_URL=${baseURL}/api/e2e/ical/daughter FAMILY_PLANNER_FEED_SHARED_URL=${baseURL}/api/e2e/ical/shared npm run start -- --hostname 127.0.0.1 --port ${e2ePort}`,
    url: `${baseURL}/sign-in`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "signed-out",
      use: {
        ...devices["Desktop Chrome"],
        baseURL,
      },
      testMatch: /signed-out\.spec\.ts/,
    },
    {
      name: "authenticated",
      use: {
        ...devices["Desktop Chrome"],
        baseURL,
        viewport: { width: 1366, height: 1024 },
      },
      testMatch: /authenticated\.spec\.ts/,
    },
  ],
});
