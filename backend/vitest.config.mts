import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**"],
    coverage: {
      exclude: [
        "vitest.config.mts",
        "eslint.config.js",
        "env.ts",
        "index.ts",
        "server.ts",
        "data/**",
        "routes/**",
        "prisma/**",
        "prisma.config.ts",
        "generated/**",
        "dist/**",
        "../src/**",
        "node_modules/**",
        "**/*.test.*",
      ],
    },
  },
});
