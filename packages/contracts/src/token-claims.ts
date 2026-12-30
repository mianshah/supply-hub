// The three kinds of badge that a token may carry. Anything else is not a user of Supply Hub
import { z } from "zod";

// discriminatedUnion = party_type decides which other facts must be there
export const TokenClaimsSchema = z.discriminatedUnion("party_type", [
  // A planner works for Adidas and sees everything, so there is no id
  z.object({ party_type: z.literal("planner") }),
  // Without the id we wouldn't know WHICH supplier. guid, because our practice ids aren't real uuids
  z.object({ party_type: z.literal("supplier"), party_id: z.guid() }),
  // The same for a warehouse
  z.object({ party_type: z.literal("warehouse"), party_id: z.guid() }),
]);
