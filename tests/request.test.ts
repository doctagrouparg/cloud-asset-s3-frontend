import { once } from "node:events";
import { createServer, type IncomingMessage, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, onTestFinished, test, vi } from "vitest";
import { getAuthSession, postAuthLogin, postAuthLogout } from "@/api/client";
import { ApiError, ConnectionError } from "@/lib/errors";

const ana = { id: "1", email: "ana@ejemplo.test", name: "Ana", role: "SUPER_ADMIN" };
const session = { data: { user: ana, csrfToken: "un-token" }, meta: {} };

// Something that answers instead of the API. It says where it is, as API_INTERNAL_URL does.
async function serve(answer: RequestListener) {
  const requests: IncomingMessage[] = [];
  const server = createServer((request, response) => {
    requests.push(request);
    answer(request, response);
  }).listen(0);
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  await once(server, "listening");
  return { baseUrl: `http://localhost:${(server.address() as AddressInfo).port}`, requests };
}

const send = (status: number, body: unknown, headers = {}) =>
  serve((_request, response) => {
    response.writeHead(status, headers);
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  });

// The real time limit is of many seconds.
function shortenTheWait() {
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => timeout(100));
  onTestFinished(() => spy.mockRestore());
  return spy;
}

test("the data arrives with its type, and what the contract does not have is ignored", async () => {
  const data = { ...session.data, user: { ...ana, nuevo: true }, otro: [1] };
  const { baseUrl, requests } = await send(200, { ...session, data });

  const answer = await getAuthSession({ baseUrl, headers: { cookie: "a=b" } });

  // It compiles because the client knows its fields.
  expect(answer.data.user.name.toUpperCase()).toBe("ANA");
  expect(requests).toMatchObject([
    { method: "GET", url: "/api/v1/auth/session", headers: { cookie: "a=b" } },
  ]);
});

test("an error of the API arrives with all that the screen needs", async () => {
  const details = [{ field: "email", message: "No es un correo" }];
  const error = { code: "VALIDATION_ERROR", message: "Hay datos mal", requestId: "c0a8", details };
  const { baseUrl } = await send(400, { error });

  const failed = await postAuthLogin({ email: "ana", password: "x" }, { baseUrl }).catch(
    (it) => it,
  );

  expect(failed).toBeInstanceOf(ApiError);
  expect(failed).toMatchObject({ status: 400, ...error });
});

test("after too many attempts, it says how long to wait", async () => {
  const error = { code: "RATE_LIMITED", message: "Demasiados intentos", requestId: "c0a8" };
  const { baseUrl } = await send(429, { error }, { "Retry-After": "840" });

  const failed = getAuthSession({ baseUrl });

  await expect(failed).rejects.toMatchObject({ ...error, retryAfter: 840, details: [] });
});

test.each([
  ["a page of Nginx", "<html><h1>502 Bad Gateway</h1></html>"],
  ["nothing", ""],
  ["another JSON", "null"],
])("an error that is not of the API is a general one: %s", async (_name, body) => {
  const { baseUrl } = await send(502, body);

  const failed = await getAuthSession({ baseUrl }).catch((it) => it);

  expect(failed).toBeInstanceOf(ApiError);
  expect(failed).toMatchObject({ status: 502, message: "Algo salió mal", requestId: undefined });
});

test.each<[string, RequestListener]>([
  ["it closes the connection", (request) => request.destroy()],
  ["it never answers", () => {}],
  ["it stops in the middle", (_request, response) => response.write('{"data":')],
  [
    "it closes in the middle",
    (_request, response) => response.write('{"data":', () => response.destroy()),
  ],
  ["it is a page that is not of the API", (_request, response) => response.end("<html></html>")],
])("without an answer of the API there is no connection: %s", async (_name, answer) => {
  const wait = shortenTheWait();
  const { baseUrl } = await serve(answer);

  await expect(getAuthSession({ baseUrl })).rejects.toBeInstanceOf(ConnectionError);
  expect(wait).toHaveBeenCalledWith(15_000);
});

test("with the API off there is no connection either", async () => {
  // Nobody listens on port 1.
  const failed = getAuthSession({ baseUrl: "http://localhost:1" });

  await expect(failed).rejects.toBeInstanceOf(ConnectionError);
});

test("a request that the screen stopped did not fail", async () => {
  const { baseUrl } = await serve(() => {});
  const screen = new AbortController();

  const stopped = getAuthSession({ baseUrl, signal: screen.signal });
  screen.abort();

  await expect(stopped).rejects.toMatchObject({ name: "AbortError" });
});

test("the server does not keep the token of anybody", async () => {
  const { baseUrl, requests } = await send(200, session);

  await getAuthSession({ baseUrl });
  await postAuthLogout({ baseUrl });

  expect(requests.map(({ headers }) => headers["x-csrf-token"])).toEqual([undefined, undefined]);
});
