import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage } from "node:http";
import { pino } from "pino";
import { hideSecrets } from "./hide-secrets.ts";

// What does not come from a request has the ID of this run of the server.
const ids = new AsyncLocalStorage<{ requestId: string; path?: string }>({
  defaultValue: { requestId: randomUUID() },
});

// Node.js says it before it gives the request to Next.js, so all that it prints has its ID.
subscribe("http.server.request.start", (message) => {
  const { request } = message as { request: IncomingMessage };
  const [path] = (request.url ?? "").split("?");
  ids.enterWith({ requestId: randomUUID(), path });
});

// biome-ignore lint/style/noProcessEnv: it starts before Next.js, and config/env.ts needs Next.js.
const version = process.env.APP_VERSION || "unknown";

export const logger = pino({
  base: { service: "dashboard", version },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (level) => ({ level }) },
  // It has to be a copy: pino adds to it what the line says.
  mixin: () => ({ ...ids.getStore() }),
  hooks: { streamWrite: hideSecrets },
});
