// Lets only some kinds of users through. It stands AFTER party.ts, because it needs the badge
import type { NextFunction, Request, Response } from "express";
import type { Party } from "@supply-hub/db";
import { ApiError } from "../api-error.js";

// "planner" | "supplier" | "warehouse", taken from the badge itself.
// So a typing mistake such as "plannr" is a red line in the editor
type Role = Party["type"];

// A function that makes a helper, like validateBody(): written once, used on many routes.
// "...allowed" = put in as many roles as you like. They arrive here as one list
export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    // party.ts put it there AFTER checking the token, so we may believe it
    const badge: Party = res.locals.party;
    // Is the role of this person in the list?
    if (!allowed.includes(badge.type)) {
      // BLANK 1: we know who they are, but it isn't their job. Which code?
      throw new ApiError(
        403,
        `Only the ${allowed.join(" or the ")} can do this`,
      );
    }
    // BLANK 2: the role fits. How does the next helper get its turn?
    next();
  };
}
