// All questions about purchase orders. The promise is in packages/contracts/openapi.yaml
import { Router } from "express"; // makes a group of routes
import {
  ChangeStatusSchema, // the body of /status
  CreatePurchaseOrderSchema, // the body of a new order
  ListOrdersSchema, // limit and cursor
  ShippingNoticeSchema, // the body of /shipping-notice
  type PurchaseOrder, // the shape of one order in our answer
  type PurchaseOrderPage, // the shape of a list
} from "@supply-hub/contracts";
import { forParty, type Party } from "@supply-hub/db"; // the database, always with a badge
import { ApiError } from "../../api-error.js"; // an error that knows its status code
import { validateBody } from "../../middleware/validate-body.js"; // checks the body first
import { changeStatus } from "./change-status.js"; // the step, plus the line in the notebook
import { createOrder } from "./create-order.js"; // the order, its lines and the first history line
import { readOrderId } from "./order-id.js"; // "abc" is not an id: 400
import { shipOrder } from "./ship-order.js"; // the step, plus the notice
import { requireRole } from "../../middleware/require-role.js"; // who may use a route

// A small group of routes. app.ts puts "/purchase-orders" in front of every path in here
export const orderRoutes: Router = Router();

// Also fetch the lines, the product of each line (the sku is in the products table), and the notice
const withDetails = {
  lines: { include: { product: true } },
  shippingNotice: true,
} as const;

// What the database gives us: only the parts that we need
type OrderRow = {
  id: string;
  supplierId: string;
  warehouseId: string;
  status: PurchaseOrder["status"]; // the same six words as in our Zod schema
  version: number;
  expectedDelivery: Date; // Prisma gives us a Date, but JSON only knows text
  createdAt: Date;
  lines: { quantity: number; product: { sku: string } }[]; // [] = a list
  shippingNotice: {
    carrier: string;
    trackingNumber: string;
    expectedArrival: Date;
  } | null;
};

// "2027-02-01T00:00:00.000Z" becomes "2027-02-01": the contract promises a day, without a time
const toDay = (date: Date) => date.toISOString().slice(0, 10);

// Turns a database row into the shape that the contract promises.
// We name every field, so a new column in the table never leaks out by accident
function toAnswer(row: OrderRow): PurchaseOrder {
  const notice = row.shippingNotice; // null until the truck has left
  return {
    id: row.id,
    supplierId: row.supplierId,
    warehouseId: row.warehouseId,
    status: row.status,
    version: row.version, // the warehouse must send this back when it receives
    expectedDelivery: toDay(row.expectedDelivery),
    createdAt: row.createdAt.toISOString(), // the standard way to write a moment as text
    // The caller knows products by their sku, not by our internal id
    lines: row.lines.map((l) => ({ sku: l.product.sku, quantity: l.quantity })),
    shippingNotice: notice && {
      carrier: notice.carrier,
      trackingNumber: notice.trackingNumber,
      expectedArrival: toDay(notice.expectedArrival),
    },
  };
}

// Reads one order with this badge. Two routes need it: GET, and POST after saving
async function readOrder(badge: Party, id: string): Promise<PurchaseOrder> {
  const row = await forParty(badge).purchaseOrder.findUnique({
    where: { id },
    include: withDetails,
  });
  // null = it doesn't exist, OR this party may not see it. We say the same in both cases,
  // because "it exists, but not for you" would already tell a competitor something
  if (!row) throw new ApiError(404, "There is no purchase order with this id");
  return toAnswer(row);
}

// GET /purchase-orders?limit=20&cursor=... = a list, newest first, one page at a time
orderRoutes.get("/", async (req, res) => {
  // The address is input too, so we check it like a body
  const query = ListOrdersSchema.safeParse(req.query);
  if (!query.success)
    throw new ApiError(400, "limit must be 1 to 100, and cursor must be an id");
  const { limit, cursor } = query.data;
  const badge: Party = res.locals.party; // the guards show each party only its own orders

  const rows = await forParty(badge).purchaseOrder.findMany({
    // Newest first. Two orders can have the same createdAt, so the id decides then.
    // Without it, their order could change between two pages, and one could get lost
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    // One more than we show: if it's there, we know that there is a next page
    take: limit + 1,
    // Start at the order from the cursor, and skip that one: the caller has it already
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    include: withDetails,
  });

  const shown = rows.slice(0, limit); // without the extra one
  const page: PurchaseOrderPage = {
    items: shown.map(toAnswer),
    // More rows than we show? Then the last one we show is the place to continue
    nextCursor: rows.length > limit ? (shown.at(-1)?.id ?? null) : null,
  };
  res.json(page);
});

// The ROLE guard stands BEFORE the VALIDATION body check: whoever may not come in
// doesn't need to hear which fields are missing
orderRoutes.post(
  "/",
  requireRole("planner"),
  validateBody(CreatePurchaseOrderSchema),
  async (req, res) => {
    const badge: Party = res.locals.party; // who is asking? party.ts put it there
    const id = await createOrder(badge, req.body);
    // Read it back, so the caller sees what the database filled in: id, status, version
    res.status(201).json(await readOrder(badge, id)); // 201 = something new was saved
  },
);

// GET /purchase-orders/:id = one order
orderRoutes.get("/:id", async (req, res) => {
  const id = readOrderId(req.params.id);
  res.json(await readOrder(res.locals.party, id)); // the status is 200 by itself
});

// POST /purchase-orders/:id/status = move one order one step.
// validateBody stands in front, so "from" and "to" are real status words in here
orderRoutes.post(
  "/:id/status",
  validateBody(ChangeStatusSchema),
  async (req, res) => {
    const id = readOrderId(req.params.id);
    // await, or we would answer before the work is done
    await changeStatus(res.locals.party, id, req.body);
    res.json({ id, status: req.body.to }); // tell the caller where the order is now
  },
);
// Only the supplier has the goods, so only they can say that they have left
// POST /purchase-orders/:id/shipping-notice = the truck has left
orderRoutes.post(
  "/:id/shipping-notice",
  requireRole("supplier"),
  validateBody(ShippingNoticeSchema),
  async (req, res) => {
    const id = readOrderId(req.params.id);
    await shipOrder(res.locals.party, id, req.body);
    // 201 = something new was saved. We send back what we saved
    res.status(201).json(req.body);
  },
);
