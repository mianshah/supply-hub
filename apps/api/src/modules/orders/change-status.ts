// Moves one order one step, and writes down who did it. Both are saved, or none
import type { ChangeStatus, PurchaseOrderStatus } from "@supply-hub/contracts";
import { withParty, type Party, type Tx } from "@supply-hub/db";
import { ApiError } from "../../api-error.js";
import { checkStep } from "./order-status.js"; // your rules table

// The two saves of every step: the new status and the line in the notebook.
// It gets tx from the caller, so the caller can add more work to the same transaction
export async function moveOrder(
  tx: Tx, // the open transaction, with the badge already on
  party: Party, // who is asking
  id: string, // which order
  from: PurchaseOrderStatus, // where the caller thinks the order is
  to: PurchaseOrderStatus, // where it should go
) {
  // updateMany, because it tells us how many rows it changed
  const { count } = await tx.purchaseOrder.updateMany({
    // "status: from" = only if the order is still where the caller thinks it is
    where: { id, status: from },
    // The version goes up too, so receiveStock() notices an old screen
    data: { status: to, version: { increment: 1 } },
  });

  // 0 rows is not an error in SQL, so we must find out ourselves why nothing changed
  if (count === 0) {
    const order = await tx.purchaseOrder.findUnique({ where: { id } });
    // It doesn't exist, OR this party may not see it. We say the same in both cases
    if (!order) throw new ApiError(404, "There is no purchase order with this id");
    // It does exist, but it isn't where the caller thinks it is
    throw new ApiError(409, `This order is ${order.status} now. Load it again`);
  }

  // The line in the notebook. "when" is missing on purpose: the database fills it in
  await tx.poStatusChange.create({
    data: {
      purchaseOrderId: id, // which order
      fromStatus: from,
      toStatus: to,
      partyType: party.type,
      // which supplier or warehouse. A planner has no id, so we save null
      partyId: party.type === "planner" ? null : party.id,
    },
  });
}

// A step that needs nothing extra: submit, confirm or cancel
export async function changeStatus(
  party: Party,
  id: string,
  { from, to }: ChangeStatus,
) {
  // The rules come first. A wrong step throws here, and never reaches the database
  checkStep(party.type, from, to);
  // One transaction: a new status without a history row would be a hole in the notebook
  await withParty(party, (tx) => moveOrder(tx, party, id, from, to));
}
