import type { NextFunction, Request, Response } from "express";
import type { Party } from "@supply-hub/db";
import { ApiError } from "../api-error.js";

// PRACTICE ONLY: the caller just SAYS who they are, and we believe it.
// On Day 9 the badge comes from a real login, and this list goes away.
// A Map, so that only these five names work. The ids come from demo-data.sql
const practiceBadges = new Map<string, Party>([
  ["planner", { type: "planner" }],
  ["fast-feet", { type: "supplier", id: "11111111-1111-1111-1111-111111111111" }],
  ["lace-works", { type: "supplier", id: "22222222-2222-2222-2222-222222222222" }],
  ["berlin", { type: "warehouse", id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }],
  ["lyon", { type: "warehouse", id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" }],
]);

export function party(req: Request, res: Response, next: NextFunction) {
  // A header is a small extra fact next to the body. No header = planner, as before
  const badge = practiceBadges.get(req.get("X-Practice-Badge") ?? "planner");
  // A typing mistake must not turn into a planner, who may see everything
  if (!badge) throw new ApiError(400, "This practice badge does not exist");
  res.locals.party = badge; // the pocket of this one request, like requestId
  next(); // without this line the caller waits for ever
}
