import express, { type Express } from "express";
import { requestId } from "./middleware/request-id.js";
import { pingDatabase } from "@supply-hub/db";

export const app: Express = express();

app.use(requestId);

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
