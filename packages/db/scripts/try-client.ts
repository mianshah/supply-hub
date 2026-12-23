// Import the ONE shared client; ".js" because of the nodenext rule (tsx maps it to client.ts).
import { prisma } from "../src/client.js";
import { forParty } from "../src/for-party.js";

const FAST_FEET = "11111111-1111-1111-1111-111111111111";

try {
  // LOOK 0: which key are we using? Must say app_user, or every result below proves nothing
  const who = await prisma.$queryRaw`SELECT current_user::text AS login`;
  console.log("Logged in as:", who);
  // LOOK 1: no badge at all
  const before = await prisma.purchaseOrder.findMany();
  console.log("1. No badge:", before.length, "POs");
  // LOOK 2: BEGIN. Everything sent through tx is on the same mat
  const mine = await prisma.$transaction(async (tx) => {
    // Badge part 1: what kind of party. true = only until COMMIT, so it can't leak to the next user
    await tx.$executeRaw`SELECT set_config('app.party_type', 'supplier', true)`;
    // Badge part 2: which one. Prisma sends ${...} separately from the SQL, so it can't be read as SQL
    await tx.$executeRaw`SELECT set_config('app.party_id', ${FAST_FEET}, true)`;
    // The query. Note: no "where supplierId = ...". The guard does the filtering
    return tx.purchaseOrder.findMany();
  }); // end of the function = COMMIT, and the badge comes off
  // Print only the last character of each id: 1, 2 or 3 tells you which PO it is
  console.log(
    "2. Fast Feet badge:",
    mine.map((po) => po.id.slice(-1)),
  );
  // LOOK 3: the same query as LOOK 1, after the transaction has ended
  const after = await prisma.purchaseOrder.findMany();
  console.log("3. After COMMIT:", after.length, "POs");

  // LOOK 4: a client for Fast Feet. No set_config here, because forParty() does it for every query
  const fastFeet = forParty({ type: "supplier", id: FAST_FEET });
  // Looks like a normal Prisma query, so app code stays simple
  const ffOrders = await fastFeet.purchaseOrder.findMany();
  // Must match LOOK 2, or the robot isn't doing what we did by hand
  console.log(
    "4. Fast Feet:",
    ffOrders.map((po) => po.id.slice(-1)),
  );

  // LOOK 5: the competitor. Must never see a Fast Feet order
  const laceWorks = forParty({
    type: "supplier",
    id: "22222222-2222-2222-2222-222222222222",
  });
  const lwOrders = await laceWorks.purchaseOrder.findMany();
  console.log(
    "5. Lace Works:",
    lwOrders.map((po) => po.id.slice(-1)),
  );

  // LOOK 6: a different kind of party, so a different policy decides which rows come back
  const berlin = forParty({
    type: "warehouse",
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  });
  const berlinOrders = await berlin.purchaseOrder.findMany();
  console.log(
    "6. Berlin:",
    berlinOrders.map((po) => po.id.slice(-1)),
  );

  // LOOK 7: planners see everything
  const planner = forParty({ type: "planner" });
  const plannerOrders = await planner.purchaseOrder.findMany();
  console.log(
    "7. Planner:",
    plannerOrders.map((po) => po.id.slice(-1)),
  );

  // LOOK 8: Fast Feet guesses the id of a competitor's order. The real attack we're stopping
  const stolen = await fastFeet.purchaseOrder.findUnique({
    where: { id: "00000000-0000-0000-0000-000000000002" },
  });
  // No .map here: findUnique gives one object or null, not a list
  console.log("8. Fast Feet asks for PO 2:", stolen);
  // LOOK 9: the control. A planner asks for the SAME id and must get it.
  // If this is null too, the id is wrong and LOOK 8 proves nothing
  const control = await planner.purchaseOrder.findUnique({
    where: { id: "00000000-0000-0000-0000-000000000002" }, // exactly the same id as in LOOK 8
  });
  console.log("9. Planner asks for PO 2:", control?.id);
} finally {
  // Close the connections even after an error, or Node never exits
  await prisma.$disconnect();
}
