import { STATUS_CODES } from "node:http";
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../api-error.js";
import { isDuplicate, OrderChangedError } from "@supply-hub/db";
import { log } from "../log.js";

// Decides which answer fits. It asks from top to bottom, and the first match wins
function toApiError(error: unknown): ApiError {
  // We threw it ourselves, so it already knows its code
  if (error instanceof ApiError) return error;

  // express.json() puts this word on the error when it can't read the body: the caller must fix it
  if ((error as { type?: string }).type === "entity.parse.failed") {
    return new ApiError(400, "The Payload is not valid JSON!");
  }

  // express.json() has more reasons to refuse a body: too big (413), or an unknown text encoding (415).
  // Its errors carry a status. 4xx = the caller must fix it, so a 500 ("our fault") would be wrong
  const status = (error as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    return new ApiError(status, STATUS_CODES[status] ?? "Bad Request");
  }

  // The data is fine, but we have it already. Not a 400, or the caller looks for a mistake in the data
  if (isDuplicate(error)) return new ApiError(409, "This already exists");

  // Somebody else was faster, or the order isn't shipped. Loading it again helps, so it's not a 500
  if (error instanceof OrderChangedError)
    return new ApiError(409, error.message);

  // Nobody recognised it, so it's our own fault. No details, because they could be secret
  return new ApiError(500, "Something went wrong on our side");
}

// The only place that turns an error into an answer, so every error looks the same.
// Express knows it's for errors because it has FOUR arguments, so next must stay, even if we don't use it
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const answer = toApiError(error);

  // Only our own problems: write the real error in our window, with the number in front so we can find it
  // Only our own problems (5xx). For a 4xx, the normal line from request-id.ts is enough
  if (answer.status >= 500)
    // BLANK 6: "info" or "error"?
    log("error", "unexpected error", {
      // BLANK 7: where does request-id.ts keep the number?
      requestId: res.locals.requestId,
      // JSON.stringify makes {} out of an error, so we take its text ourselves
      error: error instanceof Error ? error.stack : String(error),
    });

  // The standard asks for this next to a 401: it tells the caller to send a Bearer token
  if (answer.status === 401) res.set("WWW-Authenticate", "Bearer");
  // problem+json is the standard shape for errors, so other teams already know how to read it
  res.status(answer.status).type("application/problem+json").json({
    status: answer.status,
    title: STATUS_CODES[answer.status],
    detail: answer.message,
    requestId: res.locals.requestId,
    errors: answer.errors,
  });
}
