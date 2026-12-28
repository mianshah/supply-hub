import type { NextFunction, Request, Response } from "express";
import type { Party } from "@supply-hub/db";
// PRACTICE ONLY: everybody is a planner. On Day 9 the badge comes from a real login
const practiceBadge: Party = { type: "planner" };
export function party(req: Request, res: Response, next: NextFunction) {
  res.locals.party = practiceBadge; // the pocket of this one request, like requestId
  next(); // without this line the caller waits for ever
}
