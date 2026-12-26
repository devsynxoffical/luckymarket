import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    // The integration tests share one Odoo database, so files run one after another.
    fileParallelism: false,
  },
});
