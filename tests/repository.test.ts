import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const git = (...args: string[]) => promisify(execFile)("git", args);

test("the .doc folder never reaches Git", async () => {
  await git("check-ignore", ".doc/anything.md");
});

test("no variable is left fixed when it compiles", async () => {
  // Git ends with 1 when it finds nothing.
  await expect(git("grep", "NEXT_PUBLIC_", "--", ":!tests", ":!*.md")).rejects.toMatchObject({
    code: 1,
    stdout: "",
  });
});

test("this one fails on purpose", () => {
  expect(1).toBe(2);
});
