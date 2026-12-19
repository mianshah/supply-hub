// Scratch script: our first real query from TypeScript. Delete after Block A (don't commit).

// Import the ONE shared client; ".js" because of the nodenext rule (tsx maps it to client.ts).
import { prisma } from "../src/client.js";

try {
  // INSERT one supplier. We send only code + name; Postgres fills the rest through column DEFAULTs.
  const created = await prisma.supplier.create({
    data: { code: "TRY2", name: "Try-Out Textiles" },
  });
  console.log("Created:", created);

  // SELECT the newest suppliers. id is the tie-breaker when two rows share a created_at (Day 4 lesson).
  const newest = await prisma.supplier.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 5, // take = SQL LIMIT: at most 5 rows
  });
  console.log("Newest suppliers:", newest);
} finally {
  // Always close the connection pool, even if a query threw. Otherwise Node keeps running and never exits.
  await prisma.$disconnect();
}
