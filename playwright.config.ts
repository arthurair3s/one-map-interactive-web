import { defineConfig, devices } from "@playwright/test";

// Prerequisite: `docker compose up -d postgres api` in the sibling one-map-interactive repo.
// This config doesn't start it, but e2e/global-setup.ts stops the run if the seeded data
// isn't there. The browser is Playwright's own bundle, pinned to the installed
// @playwright/test version: `npx playwright install chromium` once per machine, and again
// after upgrading that package.
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // One page at a time: every test boots the 3D map, which headless Chromium renders on the
  // CPU, and `next dev` compiles routes on demand. Parallel pages compete for that CPU and
  // save about a second on a suite this small.
  workers: 1,
  // Opening an island blocks the main thread while the modal's 3D preview (a second WebGL
  // canvas) is created: ~0.5s here, several times that on a busy or slower machine. The
  // limits leave room for it; a passing test never waits for them.
  timeout: 60_000,
  expect: { timeout: 15_000 },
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
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
