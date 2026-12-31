// Knocks on three doors with different users, and prints which code comes back
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { app } from "../src/app.js";
import { login } from "./login.js";

// Start the API on any free port, so it doesn't matter if "pnpm dev" is running too
const server = app.listen(0);
await once(server, "listening"); // wait until it really runs
const address = `http://localhost:${(server.address() as AddressInfo).port}/purchase-orders`;

// Sends one POST and prints the answer in one line. No user = no token
async function knock(
  name: string,
  user: string | null,
  path: string,
  body: object,
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (user) headers.Authorization = `Bearer ${await login(user)}`;
  const answer = await fetch(address + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body), // an object can't travel, but text can
  });
  const json = await answer.json();
  // An error has a "detail". Without one, it worked, so we show the new status
  console.log(`${name}: ${answer.status} ${json.detail ?? json.status}`);
  return json;
}

// A good order for Fast Feet, going to Berlin. The ids come from demo-data.sql
const order = {
  supplierId: "11111111-1111-1111-1111-111111111111",
  warehouseId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  expectedDelivery: "2027-02-15",
  lines: [{ sku: "SHOE-42", quantity: 10 }],
};
// A good shipping notice
const notice = {
  carrier: "DHL",
  trackingNumber: "DHL-900",
  expectedArrival: "2027-02-14",
};

// Door 1: create an order. {} = an empty body, so every field is missing
await knock("1 No token, good order    ", null, "", order);
await knock("2 Finn, good order        ", "fast-feet", "", order);
await knock("3 Finn, empty body        ", "fast-feet", "", {});
await knock("4 Paula, empty body       ", "planner", "", {});
const { id } = await knock("5 Paula, good order       ", "planner", "", order);

// Door 2: ship the order that Paula just made. It's still a draft
await knock(
  "6 Paula ships             ",
  "planner",
  `/${id}/shipping-notice`,
  notice,
);
await knock(
  "7 Lena (Lace Works) ships ",
  "lace-works",
  `/${id}/shipping-notice`,
  notice,
);
await knock(
  "8 Finn ships              ",
  "fast-feet",
  `/${id}/shipping-notice`,
  notice,
);

// Door 3: receive it. Again an empty body
await knock("9 Finn receives, empty    ", "fast-feet", `/${id}/receipt`, {});

// The server and the database stay open, so without this line the file never ends
process.exit(0);
