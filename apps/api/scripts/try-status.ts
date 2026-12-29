// Walks one new order through its life, with a different badge for each step
import type { ChangeStatus } from "@supply-hub/contracts";
import { forParty, type Party } from "@supply-hub/db";
import { ApiError } from "../src/api-error.js";
import { changeStatus } from "../src/modules/orders/change-status.js";
import { shipOrder } from "../src/modules/orders/ship-order.js";

// The badges. The ids come from demo-data.sql
const planner: Party = { type: "planner" };
const fastFeet: Party = { type: "supplier", id: "11111111-1111-1111-1111-111111111111" };
const laceWorks: Party = { type: "supplier", id: "22222222-2222-2222-2222-222222222222" };

// A new order for Fast Feet each time, so you can run this file as often as you like
const { id } = await forParty(planner).purchaseOrder.create({
  data: {
    supplierId: fastFeet.id,
    warehouseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", // Berlin
    expectedDelivery: new Date("2027-02-01"),
  },
});

// Tries one step and prints the result, so that one refusal doesn't stop the whole file
async function step(
  name: string,
  party: Party,
  from: ChangeStatus["from"],
  to: ChangeStatus["to"],
) {
  try {
    await changeStatus(party, id, { from, to });
    console.log(`${name}: ${from} -> ${to}: done`);
  } catch (error) {
    // Not one of our own refusals? Then it's a real problem, so don't hide it
    if (!(error instanceof ApiError)) throw error;
    console.log(`${name}: ${from} -> ${to}: ${error.status} ${error.message}`);
  }
}

await step("1 Planner   ", planner, "draft", "submitted");
await step("2 Planner   ", planner, "submitted", "confirmed");
await step("3 Lace Works", laceWorks, "submitted", "confirmed");
await step("4 Fast Feet ", fastFeet, "submitted", "confirmed");
await step("5 Planner   ", planner, "submitted", "cancelled");
// Shipping has its own function now, because it needs a notice
await shipOrder(fastFeet, id, { carrier: "DHL", trackingNumber: "DHL-1", expectedArrival: "2027-01-30" });
console.log("6 Fast Feet : confirmed -> shipped: done");
await step("7 Planner   ", planner, "shipped", "cancelled");

// Read the notebook of this order, oldest line first
const rows = await forParty(planner).poStatusChange.findMany({
  where: { purchaseOrderId: id },
  orderBy: { changedAt: "asc" },
});
console.log("The notebook:");
for (const row of rows) {
  console.log(`  ${row.fromStatus} -> ${row.toStatus} by ${row.partyType}`);
}

// The database connection stays open, so without this line the file never ends
process.exit(0);
