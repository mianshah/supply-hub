import {
  PurchaseOrderLineSchema,
  type PurchaseOrderLine,
} from "@supply-hub/contracts"; // the shared contract
// "type" in the import = import only the TYPE; tsc erases it, so nothing extra lands in the .js

// Pretend this text just arrived from a supplier's system (a real request body arrives on Day 9).
const body: unknown = JSON.parse('{"sku":"SHOE-42","quantity":10}'); // unknown = untrusted: TS blocks all use until checked

const result = PurchaseOrderLineSchema.safeParse(body); // the guard at the door
if (!result.success) {
  // the reject path: in the real API this becomes a 400 Bad Request response
  console.log(
    "400 Bad Request:",
    result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
  );
} else {
  const line: PurchaseOrderLine = result.data; // narrowed: TS now knows the exact shape
  console.log("Accepted:", line.sku, "x", line.quantity);
}
