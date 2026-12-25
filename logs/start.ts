import { logStrayOutput } from "./stray-output.ts";

// What the image runs. The server of Next.js prints as soon as it is imported, so this goes first.
logStrayOutput();

// Next.js creates it when it compiles, next to this folder.
const server = "../server.js";
await import(server);
