import express, { type Express } from "express";
import { requestId } from "./middleware/request-id.js";
import { validateBody } from "./middleware/validate-body.js";
import { pingDatabase, forParty } from "@supply-hub/db";
import { ApiError } from "./api-error.js";
import {
  CreatePurchaseOrderSchema,
  type CreatePurchaseOrder,
} from "@supply-hub/contracts";
import { errorHandler } from "./middleware/error-handler.js";

export const app: Express = express();

app.use(requestId);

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

app.post(
  "/purchase-orders",
  validateBody(CreatePurchaseOrderSchema),
  (req, res) => {
    const order: CreatePurchaseOrder = req.body;
    res.json({ received: order });
  },
);

app.use((req) => {
  throw new ApiError(404, `There is nothing at ${req.method} ${req.path}`);
});

app.use(errorHandler);
