import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { getAuthSession, postAuthLogin, postAuthLogout } from "@/api/client";
import { ErrorState } from "@/components/states";

const ana = { email: "ana@ejemplo.test", password: "una-buena-clave" };

// Answers instead of the API, with a session that has that token.
function answerWith(csrfToken: string) {
  const fetch = vi.fn(async (_url: string, _options: RequestInit) =>
    Response.json({ data: { user: { name: "Ana" }, csrfToken }, meta: {} }),
  );
  vi.stubGlobal("fetch", fetch);
  return () =>
    fetch.mock.calls.map(([url, { method, headers }]) => [
      `${method} ${url}`,
      new Headers(headers).get("X-CSRF-Token"),
    ]);
}

afterEach(() => vi.unstubAllGlobals());

test("each change has the token of the session, and no screen adds it", async () => {
  const requests = answerWith("el-primero");
  await postAuthLogin(ana);
  await getAuthSession();
  await postAuthLogout();
  expect(requests()).toEqual([
    ["POST /api/v1/auth/login", null],
    ["GET /api/v1/auth/session", null],
    ["POST /api/v1/auth/logout", "el-primero"],
  ]);

  // Another session has another token.
  const later = answerWith("el-segundo");
  await getAuthSession();
  await postAuthLogout();
  expect(later().at(-1)).toEqual(["POST /api/v1/auth/logout", "el-segundo"]);
});

test("the token is not left where another script can read it", async () => {
  answerWith("un-secreto");
  await getAuthSession();

  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("un-secreto");
  expect(document.cookie).not.toContain("un-secreto");
});

test.each([
  ["the API is off", () => Promise.reject(new TypeError("Failed to fetch")), "No hay conexión"],
  ["Nginx answers", async () => new Response("<html></html>", { status: 502 }), "Algo salió mal"],
])("the screen can show what happened when %s", async (_name, answer, text) => {
  vi.stubGlobal("fetch", answer);

  await render(<ErrorState error={await getAuthSession().catch((error) => error)} />);

  await expect.element(page.getByRole("alert")).toMatchTextContent(text);
});
