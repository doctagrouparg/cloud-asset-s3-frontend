import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "vitest";

// Runs this code in its own process, after logs/ takes its output. Returns the lines of the log.
async function run(code: string) {
  const start = 'import { logStrayOutput } from "./logs/stray-output.ts"; logStrayOutput();';
  const args = ["--input-type=module", "--eval", `${start}\n${code}`];
  const { code: exitCode = 0, ...output } = await promisify(execFile)(process.execPath, args).catch(
    (error) => error,
  );
  expect(output.stderr).toBe("");
  const lines: string[] = output.stdout.split("\n").filter(Boolean);
  return { exitCode, log: lines.map((line) => JSON.parse(line)) };
}

test.each([
  ["the drawing of Next.js", '" ▲ Next.js 16"', { msg: "Next.js 16" }],
  ["its colors", '" \\u001b[31m⨯\\u001b[39m", "It failed"', { msg: "It failed" }],
  ["a drawing and an error", '" ⨯", new Error("No answer")', { msg: "No answer" }],
  ["a text that starts with a sign", '"-5 degrees"', { msg: "-5 degrees" }],
  ["a text and an error", '"It failed:", new Error("No")', { msg: "It failed:", err: {} }],
  ["any other thing", '"Look", { token: "a", ms: 1 }', { others: [{ token: "[hidden]", ms: 1 }] }],
])("console takes %s to the log", async (_, values, expected) => {
  const { log } = await run(`console.error(${values});`);

  expect(log).toEqual([expect.objectContaining({ level: "error" })]);
  expect(log[0]).toMatchObject(expected);
});

test("each method of console has its level, and the empty lines are left out", async () => {
  const { log } = await run(`
    console.log();
    console.log("");
    for (const method of ["debug", "log", "info", "warn", "error"]) console[method](method);
  `);

  expect(log.map(({ level, msg }) => [msg, level])).toEqual([
    ["debug", "info"],
    ["log", "info"],
    ["info", "info"],
    ["warn", "warn"],
    ["error", "error"],
  ]);
});

test("a warning of Node.js is one line", async () => {
  const { log } = await run('process.emitWarning("It will not work soon");');

  expect(log).toEqual([expect.objectContaining({ level: "warn", msg: "It will not work soon" })]);
});

test.each([
  ["an error", 'throw new Error("Nobody catches it");'],
  ["a promise", 'Promise.reject(new Error("Nobody catches it")); await new Promise(() => {});'],
])("%s that nobody catches ends the process, and says why", async (_, code) => {
  const { exitCode, log } = await run(code);

  expect(exitCode).toBe(1);
  expect(log).toEqual([expect.objectContaining({ level: "fatal", msg: "Nobody catches it" })]);
  expect(log[0].err.stack).toContain("Nobody catches it");
});

test("once Next.js takes care of those errors, it decides if the server goes on", async () => {
  const { exitCode, log } = await run(`
    process.on("uncaughtException", (error) => console.error(" ⨯", "uncaughtException: ", error));
    setTimeout(() => console.log("It goes on"), 10);
    setTimeout(() => { throw new Error("Nobody catches it"); });
  `);

  expect(exitCode).toBe(0);
  expect(log.map(({ msg }) => msg)).toEqual(["uncaughtException:", "It goes on"]);
});
