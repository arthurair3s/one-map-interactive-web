import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Whatever the shell says: Vercel builds with NODE_ENV=production, the checks in prebuild included, and
// React's production build leaves out what the tests need.
Object.assign(process.env, { NODE_ENV: "test" });

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // .claude/worktrees holds full checkouts of this repo, node_modules included.
    exclude: ["node_modules", "e2e", ".claude/**"],
  },
});
