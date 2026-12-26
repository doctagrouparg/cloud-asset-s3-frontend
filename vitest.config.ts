import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const resolve = { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } };

export default defineConfig({
  test: {
    projects: [
      {
        resolve,
        test: { name: "server", include: ["tests/*.test.ts"], exclude: ["tests/image.test.ts"] },
      },
      {
        resolve,
        // Next.js replaces it when it compiles, and here its components run without it.
        define: { "process.env": {} },
        test: {
          name: "components",
          include: ["tests/components/*.test.tsx"],
          testTimeout: 5_000,
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            // The Google Chrome that is already installed: GitHub also has it, and nothing is
            // downloaded.
            provider: playwright({
              launchOptions: { channel: "chrome" },
              // Far from Argentina, to see that the dates do not depend on it.
              contextOptions: { timezoneId: "Asia/Tokyo" },
            }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
      // This one builds the image, so "pnpm test" does not run it.
      { test: { name: "image", include: ["tests/image.test.ts"] } },
    ],
  },
});
