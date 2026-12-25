import { STATUS_CODES } from "node:http";
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../api-error.js";
import { isDuplicate } from "@supply-hub/db";

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if ((error as { type?: string }).type === "entity.parse.failed") {
    return new ApiError(400, "The Payload is not valid JSON!");
  }

  if (isDuplicate(error)) return new ApiError(409, "This already exists");

  return new ApiError(500, "Something went wrong on our side");
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const answer = toApiError(error);

  if (answer.status >= 500) console.error(res.locals.requestId, error);
  res.status(answer.status).type("application/problem+json").json({
    status: answer.status,
    title: STATUS_CODES[answer.status],
    detail: answer.message,
    requestId: res.locals.requestId,
    errors: answer.errors,
  });
}
