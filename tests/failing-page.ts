import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage } from "node:http";

// The tests load it before the server. Without another build, it makes the home page fail, only
// for the requests to /?fail.
let fails = false;

subscribe("http.server.request.start", (message) => {
  const { request } = message as { request: IncomingMessage };
  fails = Boolean(request.url?.startsWith("/?fail"));
});

// biome-ignore lint/style/noProcessEnv: it has to fail where the page reads it.
process.env = new Proxy(process.env, {
  get(env, name) {
    if (fails && name === "MEDIA_URL") {
      throw new Error("Cannot use postgresql://app:not-real@postgres:5432/app");
    }
    return Reflect.get(env, name);
  },
  // Next.js also writes in it.
  set: (env, name, value) => Reflect.set(env, name, value),
});
