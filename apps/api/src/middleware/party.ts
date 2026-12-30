/*import type { NextFunction, Request, Response } from "express";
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
*/

// Finds out who is asking, and puts the badge in the pocket of this request
import type { NextFunction, Request, Response } from "express";
import { TokenClaimsSchema } from "@supply-hub/contracts";
import type { Party } from "@supply-hub/db";
import { ApiError } from "../api-error.js";
import { checkToken } from "./check-token.js";

export async function party(req: Request, res: Response, next: NextFunction) {
  // The header looks like "Bearer eyJhbGci...": two words with a space between them
  const [word, token] = (req.get("Authorization") ?? "").split(" ");
  // No token = we don't know who this is. Nobody becomes a planner by accident any more
  // BLANK 3: the status code
  if (word?.toLowerCase() !== "bearer" || !token)
    throw new ApiError(401, "Please log in first");

  // FIRST the seal. If it's wrong, this throws, and nothing below runs
  // BLANK 4: call your new function from step 8, and wait for its answer
  const facts = await checkToken(token);

  // The login is real, but does this person belong to a party? Their account may be missing it
  const claims = TokenClaimsSchema.safeParse(facts);
  // BLANK 5: we know WHO it is, but this person may not come in. Which code?
  if (!claims.success)
    throw new ApiError(403, "Your account has no place in Supply Hub yet");

  // From the words in the token to the badge that forParty() knows. A planner has no id
  const badge: Party =
    claims.data.party_type === "planner"
      ? { type: "planner" }
      : { type: claims.data.party_type, id: claims.data.party_id }; // BLANK 6
  res.locals.party = badge;
  next(); // without this line the caller waits for ever
}
