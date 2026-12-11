import { defineConfig, loadEnv, ConfigEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { securityHeaders } from "./src/securityHeaders";

export default defineConfig(({ mode }: ConfigEnv) => {
  const env = loadEnv(mode, ".", "VITE_");
  return {
    base: env.VITE_BASE_PATH || "/",
    plugins: [react(), tailwindcss()],
    preview: {
      headers: securityHeaders(env.VITE_API_URL),
    },
    server: {
      proxy: {
        "/auth": {
          target: "http://localhost:3001",
          changeOrigin: true,
        },
        "/clients": {
          target: "http://localhost:3001",
          changeOrigin: true,
        },
        "/forms": {
          target: "http://localhost:3001",
          changeOrigin: true,
        },
      },
    },
    test: {
      exclude: ["**/node_modules/**", "**/dist/**", "backend/**"],
      environment: "jsdom",
      setupFiles: "./setupTests.ts",
      coverage: {
        provider: "v8",
        reporter: ["text"],
        include: ["src/**/*.{ts,tsx}"],
        exclude: [
          "vite.config.ts",
          "eslint.config.js",
          "setupTests.ts",
          "src/main.tsx",
          "src/vite-env.d.ts",
          "src/vitest.d.ts",
          "src/types/**",
          "src/App.tsx",
          "backend/**",
          "dist/**",
          "node_modules/**",
          "**/*.test.*",
        ],
      },
    },
  };
});
