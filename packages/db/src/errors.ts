import { Prisma } from "./generated/prisma/client.js";

// Translates Prisma's code, so the API never has to know Prisma's codes
export function isDuplicate(error: unknown): boolean {
  // P2002 = this value must be unique, and it already exists
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

// Our own kind of error: the order isn't where the caller thinks it is.
// A class of its own, so that the API can tell it apart from a real crash
export class OrderChangedError extends Error {}
