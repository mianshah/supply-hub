// All questions about purchase orders. The promise is in packages/contracts/openapi.yaml
import { Router } from "express"; // makes a group of routes
import { z } from "zod"; // to check the id in the address
import { ChangeStatusSchema, type PurchaseOrder } from "@supply-hub/contracts"; // our shapes
import { forParty, type Party } from "@supply-hub/db"; // the database, always with a badge
import { ApiError } from "../../api-error.js"; // an error that knows its status code
import { validateBody } from "../../middleware/validate-body.js"; // checks the body first
import { changeStatus } from "./change-status.js"; // the step, plus the line in the notebook
// A small group of routes. app.ts puts "/purchase-orders" in front of every path in here
export const orderRoutes: Router = Router();
// Also fetch the lines, and the product of each line, because the sku is in the products table
const withLines = { lines: { include: { product: true } } } as const;
// What the database gives us: only the parts that we need
type OrderRow = {
  id: string;
  supplierId: string;
  warehouseId: string;
  status: PurchaseOrder["status"]; // the same six words as in our Zod schema
  expectedDelivery: Date; // Prisma gives us a Date, but JSON only knows text
  createdAt: Date;
  lines: { quantity: number; product: { sku: string } }[]; // [] = a list
};
// Turns a database row into the shape that the contract promises.
// We name every field, so a new column in the table never leaks out by accident
function toAnswer(row: OrderRow): PurchaseOrder {
  return {
    id: row.id,
    supplierId: row.supplierId,
    warehouseId: row.warehouseId,
    status: row.status,
    // "2027-02-01T00:00:00.000Z" becomes "2027-02-01": the contract promises a day, without a time
    expectedDelivery: row.expectedDelivery.toISOString().slice(0, 10),
    createdAt: row.createdAt.toISOString(), // the standard way to write a moment as text
    // The caller knows products by their sku, not by our internal id
    lines: row.lines.map((l) => ({ sku: l.product.sku, quantity: l.quantity })),
  };
}
// GET /purchase-orders/:id = one order
orderRoutes.get("/:id", async (req, res) => {
  // Check the id first. Postgres would refuse "abc" with an error, and the caller would get a 500
  const id = z.guid().safeParse(req.params.id);
  if (!id.success) throw new ApiError(400, "This is not a valid order id");
  const badge: Party = res.locals.party; // who is asking? party.ts put it there
  const row = await forParty(badge).purchaseOrder.findUnique({
    where: { id: id.data },
    include: withLines,
  });
  // null = it doesn't exist, OR this party may not see it. We say the same in both cases,
  // because "it exists, but not for you" would already tell a competitor something
  if (!row) throw new ApiError(404, "There is no purchase order with this id");
  res.json(toAnswer(row)); // the status is 200 by itself
});

// POST /purchase-orders/:id/status = move one order one step.
// validateBody stands in front, so "from" and "to" are real status words in here
orderRoutes.post("/:id/status", validateBody(ChangeStatusSchema), async (req, res) => {
  // The same check as in GET: "abc" is a mistake of the caller, so 400 and not 500
  const id = z.guid().safeParse(req.params.id);
  if (!id.success) throw new ApiError(400, "This is not a valid order id");
  const badge: Party = res.locals.party; // who is asking? party.ts put it there
  // await, or we would answer before the work is done
  await changeStatus(badge, id.data, req.body);
  res.json({ id: id.data, status: req.body.to }); // tell the caller where the order is now
});
