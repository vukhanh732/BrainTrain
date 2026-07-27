import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Exclude git worktrees under .worktrees/ — otherwise every test file also runs from
    // inside any active worktree, doubling counts.
    exclude: ["**/node_modules/**", "**/.worktrees/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
