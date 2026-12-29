// packages/db/src/receive-stock.ts
// "This order has arrived": marks the PO as received AND adds its goods to the stock, as one job.
import { withParty } from "./for-party.js";
// Prisma's error types, so we can recognise "this ticket already exists"
import { Prisma } from "./generated/prisma/client.js";
// Our own error, so the API can answer 409 instead of 500
import { OrderChangedError } from "./errors.js";

// What the caller must send
type ReceiveInput = {
  warehouseId: string; // who is receiving: becomes the badge
  purchaseOrderId: string; // which order arrived
  expectedVersion: number; // the version on the worker's screen
  ticket: string; // made once per click, and sent again unchanged on a retry
};

export async function receiveStock(input: ReceiveInput) {
  // Take the four values out, so the lines below stay short
  const { warehouseId, purchaseOrderId, expectedVersion, ticket } = input;
  try {
    // One transaction, with the warehouse's badge on
    return await withParty(
      { type: "warehouse", id: warehouseId },
      async (tx) => {
        // STEP 1: save the ticket first. A repeat fails here, before any stock is touched
        await tx.receiptTicket.create({ data: { purchaseOrderId, ticket } });

        // STEP 2: the version check
        // Change the PO only if all three are true. updateMany, because it reports how many rows it changed
        const { count } = await tx.purchaseOrder.updateMany({
          where: {
            id: purchaseOrderId, // this order
            status: "shipped", // goods that were never sent can't arrive
            version: expectedVersion, // nobody changed it since the worker's screen loaded
          },
          data: {
            status: "received", // the goods are here
            version: { increment: 1 }, // new sticker, so every older screen is now out of date
          },
        });
        // 0 rows is NOT an error in SQL, so we must check. Throwing undoes the ticket too
        if (count === 0) {
          throw new OrderChangedError(
            "This PO has changed or isn't shipped. Load it again.",
          );
        }

        // The line in the notebook: without it, the history would stop at "shipped"
        await tx.poStatusChange.create({
          data: {
            purchaseOrderId, // which order
            fromStatus: "shipped", // where the order was
            toStatus: "received", // where it is now
            partyType: "warehouse", // what kind of party receives goods?
            partyId: warehouseId, // which one? Look at the values at the top of the function
          },
        });

        // STEP 3: which goods were on this order?
        const lines = await tx.poLine.findMany({ where: { purchaseOrderId } });
        // Add one new stock row per line. We never change old rows: the ledger is a history
        await tx.stockLedgerEntry.createMany({
          data: lines.map((line) => ({
            warehouseId, // the goods are in this warehouse now
            productId: line.productId, // what arrived
            quantityChange: line.quantity, // how many: a plus, because stock goes up
            reason: "received" as const, // why stock changed; "as const" = exactly this word, not any text
            poLineId: line.id, // the link back to the order, for audits
          })),
        });
        // The function ends here, so everything is saved (COMMIT)
        return "received" as const;
      },
    );
  } catch (error) {
    // P2002 = Prisma's code for "this must be unique, and it already exists": the ticket was used before
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      // Not a problem: the first click did the job, so give a calm answer
      return "already received" as const;
    }
    // Anything else is a real problem: pass it on, never hide it
    throw error;
  }
}
