// Creates orders and reads them back page by page, with real requests to our API
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { forParty } from "@supply-hub/db";
import { app } from "../src/app.js";
import { login } from "./login.js";

// Start the API on any free port, so it doesn't matter if "pnpm dev" is running too
const server = app.listen(0);
await once(server, "listening");
const address = `http://localhost:${(server.address() as AddressInfo).port}/purchase-orders`;

// Sends one request with the token of this user. No body = we only want to read
async function ask(badge: string, path: string, body?: object) {
  const answer = await fetch(address + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await login(badge)}` },
    body: body && JSON.stringify(body),
  });
  return { code: answer.status, json: await answer.json() };
}

// A good order. The ids come from demo-data.sql
const order = {
  supplierId: "11111111-1111-1111-1111-111111111111", // Fast Feet
  warehouseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", // Berlin
  expectedDelivery: "2027-02-15",
  lines: [{ sku: "SHOE-42", quantity: 10 }],
};

const good = await ask("planner", "", order);
console.log("1 Planner creates    :", good.code, good.json.status, "| version", good.json.version);

const history = await forParty({ type: "planner" }).poStatusChange.findMany({
  where: { purchaseOrderId: good.json.id },
});
console.log("2 The notebook       :", history.map((row) => `${row.fromStatus} -> ${row.toStatus}`));

const notAllowed = await ask("fast-feet", "", order);
console.log("3 Fast Feet creates  :", notAllowed.code, notAllowed.json.detail);

const unknown = await ask("planner", "", { ...order, lines: [{ sku: "CASTLE", quantity: 1 }] });
console.log("4 Unknown product    :", unknown.code, unknown.json.errors);

// Two more, so that there is something to page through
await ask("planner", "", order);
await ask("planner", "", order);

// Walk through the whole list, 2 at a time, until there is no next page
const seen: string[] = [];
let path = "?limit=2";
for (let page = 1; ; page++) {
  const { json } = await ask("planner", path);
  seen.push(...json.items.map((item: { id: string }) => item.id));
  if (page <= 2) console.log(`5 Page ${page}             :`, json.items.length, "orders | next page:", json.nextCursor ? "yes" : "no");
  if (!json.nextCursor) break; // null = this was the last page
  path = `?limit=2&cursor=${json.nextCursor}`;
}
const total = await forParty({ type: "planner" }).purchaseOrder.count();
// A Set keeps each id only once, so an order that came twice would make it smaller
console.log("6 All pages together :", new Set(seen).size, "different orders of", total);

const tooMany = await ask("planner", "?limit=1000");
console.log("7 limit=1000         :", tooMany.code, tooMany.json.detail);

const lace = await ask("lace-works", "?limit=100");
const foreign = lace.json.items.filter((item: { supplierId: string }) => !item.supplierId.startsWith("2222"));
console.log("8 Lace Works' list   :", lace.json.items.length, "orders |", foreign.length, "from others");

// The server and the database stay open, so without this line the file never ends
process.exit(0);
