import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Whatever the shell says: Vercel builds with NODE_ENV=production, the checks in prebuild included, and
// React's production build leaves out what the tests need.
Object.assign(process.env, { NODE_ENV: "test" });

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // .claude/worktrees holds full checkouts of this repo, node_modules included.
    exclude: ["node_modules", "e2e", ".claude/**"],
  },
});
