import type { Error as ErrorAnswer } from "@/api/client";
import { ApiError, ConnectionError } from "@/lib/errors";

// With the API down, the connection is sometimes not rejected: it stays waiting.
const maxWait = 15_000;

interface Options extends RequestInit {
  // Only for the server of the dashboard, which does not go through Nginx: its API_INTERNAL_URL.
  baseUrl?: string;
}

// It is only in memory. When the page is loaded again, it comes with the session.
let csrfToken: string | undefined;

// What is not a JSON does not come from the API, like an error page of Nginx.
function parse(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Every call of api/client.ts goes through here. It returns what the API sent, or throws an ApiError
// or a ConnectionError.
export async function request<T>(path: string, { baseUrl, ...options }: Options = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (csrfToken && options.method !== "GET") headers.set("X-CSRF-Token", csrfToken);

  const signals = [AbortSignal.timeout(maxWait), options.signal].filter((it) => it != null);
  let response: Response;
  let text: string;
  try {
    const url = `${baseUrl ?? ""}/api/v1${path}`;
    response = await fetch(url, { ...options, headers, signal: AbortSignal.any(signals) });
    text = await response.text();
  } catch (cause) {
    // It did not fail: the screen that made the request does not need it any more.
    options.signal?.throwIfAborted();
    throw new ConnectionError("The API did not answer", { cause });
  }

  const answer = parse(text);
  if (!response.ok) {
    const error: Partial<ErrorAnswer["error"]> = answer?.error ?? {};
    const { message = "Algo salió mal", code = "UNKNOWN", requestId, details } = error;
    const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
    throw new ApiError(message, response.status, code, { requestId, details, retryAfter });
  }
  if (!answer) throw new ConnectionError("What answered is not the API");

  // The server attends many people at the same time: it cannot keep the token of any of them.
  if (!baseUrl && answer.data?.csrfToken) csrfToken = answer.data.csrfToken;
  return answer;
}
