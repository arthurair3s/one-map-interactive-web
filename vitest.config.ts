import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // .claude/worktrees holds full checkouts of this repo, node_modules included.
    exclude: ["node_modules", "e2e", ".claude/**"],
  },
});
