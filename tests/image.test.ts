import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, onTestFinished, test, vi } from "vitest";

// Builds the image and tries it with Docker, so "pnpm test" does not run it: pnpm run test:image.
const image = "cloud-asset-s3-frontend:test";
const version = "develop-aabb001-152";
const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

const docker = async (...args: string[]) =>
  (await promisify(execFile)("docker", args)).stdout.trim();
const runInside = (command: string, ...args: string[]) =>
  docker("run", "--rm", "--entrypoint", command, image, ...args);

vi.setConfig({ testTimeout: 30_000 });

beforeAll(async () => {
  const options = ["--progress", "plain", "--build-arg", `APP_VERSION=${version}`];
  await docker("build", ...options, "--tag", image, ".");
}, 600_000);

afterAll(async () => {
  await docker("image", "rm", "--force", image);
});

// Starts a container that cannot write anything in its files.
async function start(env: Record<string, string>) {
  const variables = Object.entries(env).flatMap(([key, value]) => ["--env", `${key}=${value}`]);
  const options = ["--detach", "--read-only", "--publish", "127.0.0.1::3000", ...variables];
  const container = await docker("run", ...options, image);
  onTestFinished(async () => {
    await docker("rm", "--force", container);
  });
  return container;
}

test.each(["develop", "staging"])("the same image runs in %s, without privileges", async (name) => {
  const mediaUrl = `https://media.${name}.example.com`;
  const container = await start({
    APP_ENV: name,
    API_INTERNAL_URL: "http://api:3000",
    MEDIA_URL: mediaUrl,
  });
  const url = `http://${await docker("port", container, "3000")}`;

  const page = await vi.waitFor(async () => (await fetch(url)).text(), { timeout: 10_000 });
  expect(page).toContain(`>${name}<`);
  expect(page).toContain(`>${mediaUrl}<`);
  const [, styles] = page.match(/<link rel="stylesheet" href="([^"]+)"/) ?? [];
  expect((await fetch(`${url}${styles}`)).status).toBe(200);

  expect(await docker("exec", container, "id", "-u")).not.toBe("0");

  for (const line of (await docker("logs", container)).split("\n")) {
    expect(JSON.parse(line)).toMatchObject({ level: "info", service: "dashboard", version });
  }

  await docker("stop", container);
  // It is how Next.js ends when it is asked to. If it had not listened, Docker would have killed it,
  // with 137.
  expect(await docker("inspect", "--format", "{{.State.ExitCode}}", container)).toBe("143");
});

test("ends if a variable is missing, and names it", async () => {
  await expect(docker("run", "--rm", "--env", "APP_ENV=develop", image)).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringMatching(/"level":"error".*API_INTERNAL_URL/),
    stderr: "",
  });
});

test("has the version of Node.js of package.json", async () => {
  expect(await runInside("node", "--version")).toBe(`v${manifest.engines.node}`);
});

test("only has what the server needs", async () => {
  expect((await runInside("ls", "-A", "/app")).split("\n")).toEqual([
    ".next",
    "logs",
    "node_modules",
    "package.json",
    "server.js",
  ]);
  for (const name of [".env*", "sharp*"]) {
    expect(await runInside("find", "/app", "-maxdepth", "3", "-name", name)).toBe("");
  }
});
