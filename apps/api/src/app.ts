import express, { type Express } from "express";
import { requestId } from "./middleware/request-id.js";
import { validateBody } from "./middleware/validate-body.js";
import { pingDatabase } from "@supply-hub/db";
import { ApiError } from "./api-error.js";
import {
  CreatePurchaseOrderSchema,
  type CreatePurchaseOrder,
} from "@supply-hub/contracts";
import { errorHandler } from "./middleware/error-handler.js";
import { party } from "./middleware/party.js";
import { orderRoutes } from "./modules/orders/order-routes.js";

export const app: Express = express();

// First, so that every request has a number, even one that fails in the next line
app.use(requestId);

// The body arrives as text. This makes it an object: req.body
app.use(express.json());

app.get("/health", async (req, res) => {
  try {
    // Without await, /health would say "ok" before the database has answered
    await pingDatabase();
    res.json({ status: "ok", database: "ok" });
  } catch (e) {
    // The real reason is only for us. The caller gets the number, so we can find this line
    console.error(
      res.locals.requestId,
      "Database connection error:",
      (e as Error).message,
    );
    res.status(503).json({ status: "error", database: "down" });
  }
});

// Every order question needs a badge first, so party stands in front of the routes
app.use("/purchase-orders", party, orderRoutes);

// The check stands in front of the route, so wrong data never gets here. Saving comes on Day 6
app.post(
  "/purchase-orders",
  validateBody(CreatePurchaseOrderSchema),
  (req, res) => {
    const order: CreatePurchaseOrder = req.body;
    res.json({ received: order });
  },
);

// No route wanted this request, so it doesn't exist. Must stand below all routes
app.use((req) => {
  throw new ApiError(404, `There is nothing at ${req.method} ${req.path}`);
});

// Always last: an error only travels down, so this must stand below everything that can throw
app.use(errorHandler);
