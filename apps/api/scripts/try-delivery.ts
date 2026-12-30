// Sends real requests to our API, each one with the token of a different user
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { forParty } from "@supply-hub/db";
import { app } from "../src/app.js";
import { login } from "./login.js";

// Start the API on any free port, so it doesn't matter if "pnpm dev" is running too
const server = app.listen(0);
await once(server, "listening"); // wait until it really runs
const address = `http://localhost:${(server.address() as AddressInfo).port}`;

// A new order each time, so you can run this file as often as you like
const planner = forParty({ type: "planner" });
const { id } = await planner.purchaseOrder.create({
  data: {
    supplierId: "11111111-1111-1111-1111-111111111111", // Fast Feet
    warehouseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", // Berlin
    expectedDelivery: new Date("2027-02-01"),
    // One line: 10 shoes. The id is SHOE-42 from demo-data.sql
    lines: { create: { productId: "99999999-9999-9999-9999-999999999999", quantity: 10 } },
  },
});

// Sends one request and prints the answer in one line
async function send(name: string, badge: string, path: string, body: object) {
  const answer = await fetch(`${address}/purchase-orders/${id}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await login(badge)}` },
    body: JSON.stringify(body),
  });
  const json = await answer.json();
  // An error has a "detail". Anything else worked, so we print all of it
  console.log(`${name}: ${answer.status} ${json.detail ?? JSON.stringify(json)}`);
}

// The message that the supplier sends when the truck leaves
const notice = { carrier: "DHL", trackingNumber: "DHL-778", expectedArrival: "2027-01-30" };

// Get the order ready: submitted, then confirmed
await send("0 Planner submits    ", "planner", "status", { from: "draft", to: "submitted" });
await send("0 Fast Feet confirms ", "fast-feet", "status", { from: "submitted", to: "confirmed" });

await send("1 No tracking number ", "fast-feet", "shipping-notice", { ...notice, trackingNumber: " " });
await send("2 Planner ships      ", "planner", "shipping-notice", notice);
await send("3 Lace Works ships   ", "lace-works", "shipping-notice", notice);
await send("4 The old way        ", "fast-feet", "status", { from: "confirmed", to: "shipped" });
await send("5 Fast Feet ships    ", "fast-feet", "shipping-notice", notice);
await send("6 Fast Feet, again   ", "fast-feet", "shipping-notice", notice);

// Who can read the notice? Ask the database with two warehouse badges
const berlin = forParty({ type: "warehouse", id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" });
const lyon = forParty({ type: "warehouse", id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" });
const where = { purchaseOrderId: id };
console.log("7 Berlin reads it    :", (await berlin.shippingNotice.findUnique({ where }))?.trackingNumber);
console.log("8 Lyon reads it      :", await lyon.shippingNotice.findUnique({ where }));

// ---------- Receiving ----------
// The stock of Berlin = all its ledger rows added together
async function berlinStock() {
  const total = await planner.stockLedgerEntry.aggregate({
    where: { warehouseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" },
    _sum: { quantityChange: true },
  });
  return total._sum.quantityChange;
}

// The worker opens the order on the screen. This is where the version comes from
const screen = await (
  await fetch(`${address}/purchase-orders/${id}`, { headers: { Authorization: `Bearer ${await login("berlin")}` } })
).json();
console.log("The screen shows     :", screen.status, "| version", screen.version, "|", screen.shippingNotice?.trackingNumber);
console.log("Stock before         :", await berlinStock());

// One click = one ticket
const click = { version: screen.version, ticket: crypto.randomUUID() };
await send("9  Fast Feet receives", "fast-feet", "receipt", click);
await send("10 Lyon receives     ", "lyon", "receipt", click);
await send("11 An old screen     ", "berlin", "receipt", { ...click, version: click.version - 1 });
await send("12 Berlin receives   ", "berlin", "receipt", click);
await send("13 Double click      ", "berlin", "receipt", click);
await send("14 A new click       ", "berlin", "receipt", { version: click.version + 1, ticket: crypto.randomUUID() });
console.log("Stock after          :", await berlinStock(), "(must be 10 more)");

// The server and the database stay open, so without this line the file never ends
process.exit(0);
