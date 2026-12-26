import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { contract } from "../orval.config.ts";

vi.setConfig({ testTimeout: 30_000 });

// A copy of the project, to change the contract and the client there.
const project = await mkdtemp(join(tmpdir(), "cloud-asset-s3-"));
const run = (command: string) =>
  promisify(execFile)("pnpm", ["exec", ...command.split(" ")], { cwd: project });

beforeAll(async () => {
  const files = [".gitignore", "biome.json", "orval.config.ts", "package.json", "tsconfig.json"];
  for (const name of [...files, "api", "lib"]) {
    await cp(name, join(project, name), { recursive: true });
  }
  await symlink(resolve("node_modules"), join(project, "node_modules"));
});
afterAll(() => rm(project, { recursive: true }));

test("a client that somebody edited does not pass pnpm run lint", async () => {
  const { scripts } = JSON.parse(await readFile("package.json", "utf8"));
  const [check] = scripts.lint.match(/orval .+/);
  await run(check);

  const client = join(project, "api/client.ts");
  await writeFile(client, `${await readFile(client, "utf8")}\n// A change by hand.\n`);

  await expect(run(check)).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("outdated: api/client.ts"),
  });
});

test("a screen does not compile if the new contract has no longer what it shows", async () => {
  const newContract = await (await fetch(contract)).json();
  const screen =
    'import type { User } from "@/api/client";\nexport const show = (it: User) => it.name;';
  await writeFile(join(project, "lib/screen.ts"), screen);
  await run("orval");
  await run("tsc --noEmit");

  delete newContract.components.schemas.User.properties.name;
  await writeFile(join(project, "contract.json"), JSON.stringify(newContract));
  await run("orval --input contract.json");

  await expect(run("tsc --noEmit")).rejects.toMatchObject({
    stdout: expect.stringContaining("Property 'name' does not exist on type 'User'"),
  });
});
