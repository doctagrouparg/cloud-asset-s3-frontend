import { spawn } from "node:child_process";
import { once } from "node:events";
import { rm } from "node:fs/promises";
import { type AddressInfo, createServer } from "node:net";
import { beforeAll, expect, onTestFinished, test, vi } from "vitest";

// "pnpm test" compiles once, and every test starts that same build.
const build = ".next/standalone";
const validEnv = {
  APP_ENV: "develop",
  API_INTERNAL_URL: "http://api:3000",
  MEDIA_URL: "https://media.example.com",
};

vi.setConfig({ testTimeout: 20_000 });

beforeAll(async () => {
  // Next.js copies the .env of this machine there, and the server would read it.
  await rm(`${build}/.env`, { force: true });
});

// Takes a port that nobody is using. The system picks it.
async function takePort() {
  const server = createServer().listen(0);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, "close");
  return String(port);
}

// Starts the server as its own process, which only sees these variables.
async function start(env: Record<string, string>, ...nodeOptions: string[]) {
  const port = await takePort();
  const child = spawn(process.execPath, [...nodeOptions, `${build}/server.js`], {
    env: { ...env, PORT: port, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  onTestFinished(() => {
    child.kill("SIGKILL");
  });

  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => {
      output += chunk;
    });
  }
  const ended = once(child, "close");

  return {
    // The home page, as soon as the server answers.
    page: () =>
      vi.waitFor(async () => (await fetch(`http://localhost:${port}`)).text(), { timeout: 10_000 }),
    // What it said, once it ended with an error.
    async failure() {
      const [code] = await ended;
      expect(code, output).toBe(1);
      return output;
    },
  };
}

test.each(["develop", "staging"])("the same build runs in %s, and shows it", async (name) => {
  const server = await start({ ...validEnv, APP_ENV: name });

  expect(await server.page()).toContain(`>${name}<`);
});

test("takes another MEDIA_URL when it starts again, without compiling", async () => {
  const before = await start(validEnv);
  expect(await before.page()).toContain(">https://media.example.com<");

  const after = await start({ ...validEnv, MEDIA_URL: "https://other.example.com" });
  expect(await after.page()).toContain(">https://other.example.com<");
});

test("starts with the values of .env.example", async () => {
  const server = await start({}, "--env-file=.env.example");

  expect(await server.page()).toContain(">local<");
});

test("ends if a variable is missing, and names it without showing the others", async () => {
  const { API_INTERNAL_URL: _, ...env } = validEnv;
  const server = await start(env);

  const output = await server.failure();

  expect(output).toContain("API_INTERNAL_URL");
  expect(output).not.toContain("MEDIA_URL");
  expect(output).not.toContain(validEnv.MEDIA_URL);
});

test("rejects an unknown APP_ENV, and says which ones are valid", async () => {
  const server = await start({ ...validEnv, APP_ENV: "produccion" });

  const output = await server.failure();

  expect(output).toContain("APP_ENV");
  for (const valid of ["local", "develop", "staging", "production"]) {
    expect(output).toContain(`"${valid}"`);
  }
});
