import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "server", include: ["tests/*.test.ts"], exclude: ["tests/image.test.ts"] } },
      // This one builds the image, so "pnpm test" does not run it.
      { test: { name: "image", include: ["tests/image.test.ts"] } },
    ],
  },
});
