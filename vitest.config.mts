import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { environment: "node", fileParallelism: false, testTimeout: 30_000 },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
});
