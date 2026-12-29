// The rules for the life of an order: which step may come after which, and who may take it
import type { PurchaseOrderStatus } from "@supply-hub/contracts"; // the six words
import type { Party } from "@supply-hub/db"; // the badge
import { ApiError } from "../../api-error.js"; // an error that knows its status code

// The three words that a badge can have: "planner", "supplier" or "warehouse"
type Who = Party["type"];

// Record = every status MUST have a line. Partial = inside a line, only the allowed steps
const nextSteps: Record<
  PurchaseOrderStatus,
  Partial<Record<PurchaseOrderStatus, Who>>
> = {
  // The planner is still writing: send it to the supplier, or throw it away
  draft: { submitted: "planner", cancelled: "planner" },
  // Only the supplier can promise to deliver. Until then the planner can still stop it
  submitted: { confirmed: "supplier", cancelled: "planner" },
  // The goods are still in the supplier's building, so stopping costs nothing. Once shipped, it's too late
  confirmed: { shipped: "supplier", cancelled: "planner" },
  // The truck is on the road, so it's too late to cancel. Only the warehouse can see that it arrived
  shipped: { received: "warehouse" },
  // Final: the goods are in stock. Going back would make the stock numbers wrong
  received: {},
  // Final: if we need the goods after all, we make a new order
  cancelled: {},
};

// Throws if this party may not take this step. If nothing happens, the step is allowed
export function checkStep(
  who: Who,
  from: PurchaseOrderStatus,
  to: PurchaseOrderStatus,
) {
  // The owner of the arrow. undefined = there is no such arrow
  const owner = nextSteps[from][to];
  // No arrow: the step doesn't fit where the order is now
  if (!owner)
    throw new ApiError(409, `An order can't go from ${from} to ${to}`);
  // The arrow exists, but it belongs to somebody else
  if (owner !== who)
    throw new ApiError(403, `Only the ${owner} can change ${from} to ${to}`);
}
