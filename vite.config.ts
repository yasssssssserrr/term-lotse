import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: { globals: true, environment: "jsdom", include: ["src/**/*.test.ts"] },
});
