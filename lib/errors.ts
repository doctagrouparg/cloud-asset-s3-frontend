// The two ways in which a request to the API can fail. Its client throws them, and ErrorState says
// what happened with each one.

interface ApiErrorDetails {
  // What to look for in the logs. A page of Nginx, instead of the API, does not have it.
  requestId?: string;
  // Which field is wrong and why, to say it next to it.
  details?: { field: string; message: string }[];
  // How many seconds to wait, after too many attempts.
  retryAfter?: number;
}

// The API answered with an error. The message is the one of the API, already in Spanish.
export class ApiError extends Error {
  readonly requestId?: string;
  readonly details: { field: string; message: string }[];
  readonly retryAfter?: number;

  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    { requestId, details = [], retryAfter }: ApiErrorDetails = {},
  ) {
    super(message);
    this.requestId = requestId;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

// There was no answer, or it was cut in the middle.
export class ConnectionError extends Error {}
