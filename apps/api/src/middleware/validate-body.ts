import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../api-error.js";

// Makes a helper that checks the body BEFORE the route runs, so a route may trust its data.
// A function that makes a helper: this way we write the check once and use it for any schema
export function validateBody(schema: ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    // safeParse gives us a note instead of throwing: wrong data from a caller is normal, not a surprise
    const result = schema.safeParse(req.body);
    if (!result.success) {
      // List ALL mistakes at once, so the caller doesn't have to try again and again
      const errors = result.error.issues.map((issue) => ({
        // ["lines", 0, "quantity"] becomes "lines.0.quantity". Empty path = the whole body is wrong
        field: issue.path.join(".") || "body",
        message: issue.message,
      }));
      // throw skips the route and goes straight to the error handler
      throw new ApiError(400, "Some fields are not valid", errors);
    }
    // Use the clean data: extra fields such as status: "received" are gone
    req.body = result.data;
    // Without this line, the caller waits for ever
    next();
  };
}
