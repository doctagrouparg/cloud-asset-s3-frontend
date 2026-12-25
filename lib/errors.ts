// The two ways in which a request to the API can fail. Its client throws them, and ErrorState says
// what happened with each one.

// The API answered with an error. The message is the one of the API, already in Spanish.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    // What to look for in the logs. A page of Nginx, instead of the API, does not have it.
    readonly requestId?: string,
  ) {
    super(message);
  }
}

// There was no answer, or it was cut in the middle.
export class ConnectionError extends Error {}
