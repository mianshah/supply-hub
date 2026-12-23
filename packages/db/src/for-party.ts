// forParty(): the only way app code should read or write party data.
import { prisma } from "./client.js";
// Who is asking. The "type" field decides which other fields exist: a supplier or a warehouse
// MUST have an id, a planner has none. Forget the id and TypeScript refuses to compile
export type Party =
  | { type: "planner" }
  | { type: "supplier"; id: string }
  | { type: "warehouse"; id: string };
export function forParty(party: Party) {
  // A planner has no id, so use a blank. The policies turn a blank into NULL (NULLIF), which matches nothing
  const partyId = party.type === "planner" ? "" : party.id;
  // $extends = a copy of the client with extra behaviour. The shared client stays as it was
  return prisma.$extends({
    // "query" = step in between the caller and the database
    query: {
      // For every table and every operation, so nobody can forget the badge on a new one
      $allModels: {
        // args = what the caller asked for. query(args) = the original query, ready to run
        async $allOperations({ args, query }) {
          // A list instead of a function: Prisma runs it top to bottom in ONE transaction
          // and returns a list of results. The two empty places skip the badge results
          const [, , result] = await prisma.$transaction([
            // Badge part 1: Without the type, the policies can't tell which kind of party is asking.
            prisma.$executeRaw`SELECT set_config('app.party_type', ${party.type}, true)`,
            // Badge part 2:Without the id, the guard can't match any supplier_id, so a supplier would see nothing.
            prisma.$executeRaw`SELECT set_config('app.party_id', ${partyId}, true)`,
            query(args),
          ]);
          // Give the caller only their own answer
          return result;
        },
      },
    },
  });
}
