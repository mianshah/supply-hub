import { randomUUID } from "node:crypto";
import { NextFunction, Response, Request } from "express";

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  res.locals.requestId = id; //server side to search for in logs
  res.set("X-Request-Id", id); //clients to provide for torubleshooting
  console.log(id, req.method, req.path);
  next();
}
