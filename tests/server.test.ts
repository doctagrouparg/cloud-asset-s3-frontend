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
  const child = spawn(process.execPath, [...nodeOptions, `${build}/logs/start.ts`], {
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
  // Every line has to be a JSON.
  const log = () =>
    output
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

  // As soon as the server answers.
  const get = (path: string, headers = {}) =>
    vi.waitFor(() => fetch(`http://localhost:${port}${path}`, { headers }), { timeout: 10_000 });

  return {
    get,
    log,
    // The home page.
    page: async () => (await get("/")).text(),
    // What it said last, once it ended with an error.
    async failure() {
      const [code] = await ended;
      expect(code, output).toBe(1);
      return log().at(-1);
    },
  };
}

test.each(["develop", "staging"])("the same build runs in %s, and shows it", async (name) => {
  const server = await start({ ...validEnv, APP_ENV: name });

  expect(await server.page()).toContain(`>${name}<`);
});

test("the menu only has sections that exist", async () => {
  const server = await start(validEnv);
  const page = await server.page();
  const [menu] = page.match(/<nav.*?<\/nav>/) ?? [];
  const links = [...(menu ?? "").matchAll(/href="([^"]+)"/g)].map(([, href]) => String(href));

  expect(links).toContain("/");
  for (const link of links) {
    expect((await server.get(link)).status, link).toBe(200);
  }
});

test("an address that does not exist says so in Spanish, with the menu", async () => {
  const server = await start(validEnv);

  const answer = await server.get("/no-existe");
  const page = await answer.text();

  expect(answer.status).toBe(404);
  expect(page).toContain('<html lang="es">');
  expect(page).toContain("<title>No existe · cloud-asset-s3</title>");
  expect(page).toContain(">Esta dirección no existe</h1>");
  expect(page).toContain('<nav aria-label="Secciones">');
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

  const { level, msg } = await server.failure();

  expect(level).toBe("error");
  expect(msg).toContain("API_INTERNAL_URL");
  expect(msg).not.toContain("MEDIA_URL");
  expect(msg).not.toContain(validEnv.MEDIA_URL);
});

test("rejects an unknown APP_ENV, and says which ones are valid", async () => {
  const server = await start({ ...validEnv, APP_ENV: "produccion" });

  const { msg } = await server.failure();

  expect(msg).toContain("APP_ENV");
  for (const valid of ["local", "develop", "staging", "production"]) {
    expect(msg).toContain(`"${valid}"`);
  }
});

test("logs in JSON from the first line, also what Next.js prints", async () => {
  const server = await start({ ...validEnv, APP_VERSION: "develop-aabb001-152" });
  await server.page();

  const log = server.log();

  expect(log[0].msg).toMatch(/^Next\.js \d/);
  for (const line of log) {
    expect(line).toMatchObject({
      level: "info",
      time: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/),
      service: "dashboard",
      version: "develop-aabb001-152",
      // None of these comes from a request, so they share the one of this run.
      requestId: log[0].requestId,
    });
  }
  expect(log[0].requestId).toMatch(/^[\da-f-]{36}$/);
});

test("the code that a page shows when it fails is in the log, with its reason", async () => {
  const server = await start(validEnv, "--import=./tests/failing-page.ts");
  await server.page();

  const cookie = "theme=dark; a_session=not-real";
  const pages = [
    await (await server.get("/?fail&token=not-real", { cookie })).text(),
    await (await server.get("/?fail")).text(),
  ];

  const log = server.log();
  const errors = log.filter(({ level }) => level === "error");
  expect(errors).toHaveLength(2);
  for (const [index, { err, ...line }] of errors.entries()) {
    expect(err.digest).toMatch(/^\d+$/);
    expect(pages[index]).toContain(err.digest);
    expect(err.stack).toContain("failing-page.ts");
    expect(line.path).toBe("/");
    expect(line.msg).toBe("Cannot use postgresql://app:[hidden]@postgres:5432/app");
  }
  // Each request has its own ID, and none has the one of this run.
  const { requestId } = log[0];
  expect(new Set([requestId, ...errors.map((line) => line.requestId)]).size).toBe(3);
  expect(JSON.stringify(log)).not.toContain("not-real");
});
