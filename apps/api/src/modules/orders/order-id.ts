// Checks the id in the address. Every route with /:id needs it, so we write it only once
import { z } from "zod";
import { ApiError } from "../../api-error.js";

export function readOrderId(text: unknown): string {
  // Postgres would refuse "abc" with an error, and the caller would get a 500
  const id = z.guid().safeParse(text);
  // It's a mistake of the caller, so 400
  if (!id.success) throw new ApiError(400, "This is not a valid order id");
  return id.data;
}
