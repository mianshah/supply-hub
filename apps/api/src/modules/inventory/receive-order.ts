// "The goods are here": checks who is asking, then lets receiveStock() do the work
import type { Receipt } from "@supply-hub/contracts";
import { forParty, receiveStock, type Party } from "@supply-hub/db";
import { ApiError } from "../../api-error.js";

export async function receiveOrder(party: Party, id: string, receipt: Receipt) {
  // Only a warehouse can see that goods arrived. After this line, TypeScript also knows
  // that party has an id, because every warehouse has one
  if (party.type !== "warehouse") {
    throw new ApiError(403, "Only the warehouse can receive an order");
  }

  // Can this warehouse see the order at all? Without this question, the guard on the
  // tickets table would refuse with a database error, and the caller would get a 500
  const order = await forParty(party).purchaseOrder.findUnique({ where: { id } });
  if (!order) throw new ApiError(404, "There is no purchase order with this id");

  // We do NOT check order.status here. After a double click the status is "received" already,
  // and only receiveStock() knows the ticket, so only it can say "already received"
  return receiveStock({
    warehouseId: party.id, // from the badge, never from the body: nobody receives for others
    purchaseOrderId: id,
    expectedVersion: receipt.version, // the version on the worker's screen
    ticket: receipt.ticket, // the same click = the same ticket
  });
}
