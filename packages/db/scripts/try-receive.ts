// packages/db/scripts/try-receive.ts
// Four checks on receiveStock(). You can run it as often as you like
import { prisma } from "../src/client.js";
import { forParty } from "../src/for-party.js";
import { receiveStock } from "../src/receive-stock.js";

const BERLIN = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const PO_1 = "00000000-0000-0000-0000-000000000001"; // 100 shoes, going to Berlin
// The planner may read all stock and change any PO, so it sets up the test
const planner = forParty({ type: "planner" });

// Berlin's stock = all its ledger rows added together
async function berlinStock() {
  const total = await planner.stockLedgerEntry.aggregate({
    where: { warehouseId: BERLIN }, // only Berlin's rows
    _sum: { quantityChange: true }, // add up the pluses and minuses
  });
  return total._sum.quantityChange;
}

try {
  // Put PO 1 on the truck. A change, so the version goes up by 1
  const po = await planner.purchaseOrder.update({
    where: { id: PO_1 },
    data: { status: "shipped", version: { increment: 1 } },
  });
  console.log("0. Start: version", po.version, "| stock", await berlinStock());

  // One ticket for the checks 1, 2 and 3: the worker keeps trying the same click
  const ticket = crypto.randomUUID();
  // The parts that stay the same in every call
  const request = { warehouseId: BERLIN, purchaseOrderId: PO_1, ticket };

  // CHECK 1: an old screen. The version is one too low, so this must be refused
  try {
    const answer = await receiveStock({ ...request, expectedVersion: po.version - 1 });
    console.log("1. Old version: WRONG, it said", answer, "| stock", await berlinStock());
  } catch (error) {
    console.log("1. Old version: refused | stock", await berlinStock());
    // Print the reason too, so a different error can't look like a success
    console.log("   reason:", (error as Error).message);
  }

  // CHECK 2: the worker reloads and tries again, with the SAME ticket as check 1
  const second = await receiveStock({ ...request, expectedVersion: po.version });
  console.log("2. Right version:", second, "| stock", await berlinStock());

  // CHECK 3: the same request once more, like a double click
  const third = await receiveStock({ ...request, expectedVersion: po.version });
  console.log("3. Same ticket again:", third, "| stock", await berlinStock());

  // CHECK 4: a new ticket, but the PO is already received, so step 2 must refuse it
  try {
    const answer = await receiveStock({
      ...request,
      ticket: crypto.randomUUID(), // a new click, so a new ticket
      expectedVersion: po.version + 1, // the right version: only the status is wrong now
    });
    console.log("4. Received twice: WRONG, it said", answer, "| stock", await berlinStock());
  } catch {
    console.log("4. New ticket, PO already received: refused | stock", await berlinStock());
  }
} finally {
  // Close the connections, or Node never exits
  await prisma.$disconnect();
}
