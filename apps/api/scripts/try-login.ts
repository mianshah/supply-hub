// Asks our API for the order list with good, missing and changed tokens
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { app } from "../src/app.js";
import { login } from "./login.js";

// Start the API on any free port, so it doesn't matter if "pnpm dev" is running too
const server = app.listen(0);
await once(server, "listening");
const address = `http://localhost:${(server.address() as AddressInfo).port}/purchase-orders?limit=100`;

// Sends one question and prints the answer in one line
async function ask(name: string, headers: Record<string, string>) {
  const answer = await fetch(address, { headers });
  const json = await answer.json();
  // A list has items. An error has a "detail"
  const suppliers = new Set(json.items?.map((order: { supplierId: string }) => order.supplierId.slice(0, 4)));
  console.log(`${name}: ${answer.status}`, json.detail ?? `${json.items.length} orders, suppliers: ${[...suppliers].join(" and ")}`);
}

const token = await login("fast-feet");
// The same cheat as this morning: new facts, old seal
const [header, facts, seal] = token.split(".");
const opened = JSON.parse(Buffer.from(facts!, "base64url").toString("utf8"));
opened.party_type = "planner"; // "I'm a planner now!"
const cheat = `${header}.${Buffer.from(JSON.stringify(opened)).toString("base64url")}.${seal}`;

await ask("1 No token           ", {});
await ask("2 The old way        ", { "X-Practice-Badge": "planner" });
await ask("3 Fast Feet          ", { Authorization: `Bearer ${token}` });
await ask("4 Fast Feet cheats   ", { Authorization: `Bearer ${cheat}` });
await ask("5 Planner            ", { Authorization: `Bearer ${await login("planner")}` });

// The server and the database stay open, so without this line the file never ends
process.exit(0);
