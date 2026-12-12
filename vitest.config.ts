import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      thresholds: { lines: 90, statements: 90, branches: 90, functions: 90 },
      include: ["src/db/**/*.ts", "src/features/**/*.ts", "src/hooks/ticks.ts", "src/utils/**/*.ts"],
      exclude: ["**/*.test.ts", "**/*.type.ts"],
      reporter: ["text", "html", "json-summary"],
    },
  },
});
