import { defineConfig, devices } from "@playwright/test";

// Prerequisite (not started by this config): `docker compose up -d postgres api` in the
// sibling one-map-interactive repo — the app needs real data from the API to render
// anything beyond the loading state.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // No chromium bundle downloaded for this project — reuse the system install
        // already used for manual verification this session.
        launchOptions: { executablePath: "/usr/bin/chromium" },
      },
    },
  ],
});
