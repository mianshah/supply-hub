import express, { type Express } from "express";
import { requestId } from "./middleware/request-id.js";
import { pingDatabase } from "@supply-hub/db";
import { ApiError } from "./api-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { party } from "./middleware/party.js";
import { orderRoutes } from "./modules/orders/order-routes.js";
import { receiptRoutes } from "./modules/inventory/receipt-routes.js";
import { log } from "./log.js"; // one JSON line for each thing that happens
import helmet from "helmet";

export const app: Express = express();

// First, so that every request has a number, even one that fails in the next line
app.use(requestId);
// adds security header and hide senstive information
app.use(helmet());
// The body arrives as text. This makes it an object: req.body
app.use(express.json());

app.get("/health", async (req, res) => {
  try {
    // Without await, /health would say "ok" before the database has answered
    await pingDatabase();
    res.json({ status: "ok", database: "ok" });
  } catch (e) {
    // The real reason is only for us. The caller gets the number, so we can find this line
    // One line, with names. The real reason is only for us, never for the caller
    log("error", "database connection error", {
      requestId: res.locals.requestId, // the same number that the caller sees
      error: (e as Error).message,
    });
    res.status(503).json({ status: "error", database: "down" });
  }
});

// Every order question needs a badge first, so party stands in front of the routes.
// Receiving lives in Inventory, because it changes the stock. The address stays the same for the caller
app.use("/purchase-orders", party, orderRoutes, receiptRoutes);

// No route wanted this request, so it doesn't exist. Must stand below all routes
app.use((req) => {
  throw new ApiError(404, `There is nothing at ${req.method} ${req.path}`);
});

// Always last: an error only travels down, so this must stand below everything that can throw
app.use(errorHandler);
