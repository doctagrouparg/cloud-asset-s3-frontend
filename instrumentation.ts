// Next.js runs it once, when the server starts.
export async function register() {
  // It also compiles this file for its Edge runtime, which cannot end the process.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { readEnv } = await import("./config/env");
    readEnv();
    // Only logs/ uses it, before Next.js starts. Without this, it would not be in .next/standalone.
    await import("pino");
  }
}
