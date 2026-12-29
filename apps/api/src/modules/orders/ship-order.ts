// "The truck has left": moves the order to shipped AND saves the notice. Both, or none
import type { ShippingNotice } from "@supply-hub/contracts";
import { withParty, type Party } from "@supply-hub/db";
import { moveOrder } from "./change-status.js"; // the two saves that every step needs
import { checkStep } from "./order-status.js"; // your rules table

export async function shipOrder(party: Party, id: string, notice: ShippingNotice) {
  // The rules come first: who may take this step?
  checkStep(party.type, "confirmed", "shipped");

  // One transaction: "shipped" without a notice would leave the warehouse guessing
  await withParty(party, async (tx) => {
    // The step first. If the order isn't confirmed, this throws and no notice is saved
    await moveOrder(tx, party, id, "confirmed", "shipped");
    // Then the notice, in the same transaction, so an error here undoes the step too
    await tx.shippingNotice.create({
      data: {
        purchaseOrderId: id, // which order is on the truck
        carrier: notice.carrier,
        trackingNumber: notice.trackingNumber,
        // The contract has a day as text. Prisma wants a Date, also for a DATE column
        expectedArrival: new Date(notice.expectedArrival),
      },
    });
  });
}
