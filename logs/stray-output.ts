import { stripVTControlCharacters } from "node:util";
import { logger } from "./logger.ts";

const levels = { debug: "info", log: "info", info: "info", warn: "warn", error: "error" } as const;

// What Next.js draws before its messages, like the "⨯" of an error.
const drawing = /^\s*[▲✓⨯⚠○-](?=\s|$)/;

// Next.js and the pages print with "console". Here it ends in the logger: if not, it would not be a
// JSON and nobody would hide its secrets.
export function logStrayOutput() {
  // The errors that nobody catches. Once Next.js starts it takes care of them, and prints them.
  process.on("uncaughtException", (error) => {
    if (process.listenerCount("uncaughtException") > 1) return;
    logger.fatal(error);
    process.exit(1);
  });

  // The warnings of Node.js. Without the first line, it would also print them, as errors.
  process.removeAllListeners("warning");
  process.on("warning", (warning) => logger.warn(warning));

  for (const [method, level] of Object.entries(levels)) {
    Object.assign(console, {
      [method]: (...values: unknown[]) => {
        const err = values.find((value) => value instanceof Error);
        const texts = values.filter((value) => typeof value === "string").join(" ");
        const text = stripVTControlCharacters(texts).replace(drawing, "").trim();
        const others = values.filter((value) => typeof value !== "string" && value !== err);
        // Next.js leaves empty lines between its messages.
        if (!err && !text && others.length === 0) return;
        logger[level]({ err, ...(others.length > 0 && { others }) }, text || undefined);
      },
    });
  }
}
