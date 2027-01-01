import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { log } from "../log.js";

// Our numbers are always a uuid. Anything else didn't come from the gate
const RequestIdSchema = z.uuid();

export function requestId(req: Request, res: Response, next: NextFunction) {
  // Kong puts the number here. But a caller can write this header too, so we check its shape.
  // Without the check, somebody could write whatever they like into our logs
  const fromGate = RequestIdSchema.safeParse(req.get("X-Request-Id"));
  // Is it a good number? Then use it. If not, make our own, as before.
  // BLANK 4: the number from the gate.   BLANK 5: make a new one
  const id = fromGate.success ? fromGate.data : randomUUID();

  res.locals.requestId = id; // for our own code: every log line needs it
  res.set("X-Request-Id", id); // for the caller: "my order failed, the number is ..."

  const start = performance.now(); // a stopwatch, to see which requests are slow
  const { method, path } = req; // keep them now, because Express changes path inside a router

  // "finish" = the answer is sent. Only now do we know the status, so we write the line here
  res.on("finish", () => {
    log("info", "request", {
      requestId: id,
      method,
      path,
      status: res.statusCode,
      ms: Math.round(performance.now() - start),
      // Who asked. NEVER the token: whoever reads the log could use it
      party: res.locals.party,
    });
  });
  next(); // without this line the caller waits for ever
}
