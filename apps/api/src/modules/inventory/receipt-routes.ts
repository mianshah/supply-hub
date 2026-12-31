// Receiving goods. app.ts puts "/purchase-orders" in front, like for the order routes
import { Router } from "express";
import { ReceiptSchema } from "@supply-hub/contracts";
import type { Party } from "@supply-hub/db";
import { validateBody } from "../../middleware/validate-body.js";
import { readOrderId } from "../orders/order-id.js";
import { receiveOrder } from "./receive-order.js";
import { requireRole } from "../../middleware/require-role.js";

export const receiptRoutes: Router = Router();

// POST /purchase-orders/:id/receipt = the goods are here
//only warehouse can confrim the goods recieved
receiptRoutes.post(
  "/:id/receipt",
  requireRole("warehouse"),
  validateBody(ReceiptSchema),
  async (req, res) => {
    const id = readOrderId(req.params.id);
    const badge: Party = res.locals.party; // who is asking? party.ts put it there
    const result = await receiveOrder(badge, id, req.body);
    // A double click is not an error: the goods are in stock, so 200 both times.
    // "result" says which of the two it was: "received" or "already received"
    res.json({ id, status: "received", result });
  },
);
