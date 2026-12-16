import { CreatePurchaseOrderSchema } from "@supply-hub/contracts";

const samples: unknown[] = [
  // pretend "create PO" requests from planners; unknown = untrusted
  {
    supplierId: "3f2a6c1e-8b4d-4c3a-9f1e-2b7d5a9c0e11",
    expectedDelivery: "2027-02-15",
    lines: [{ sku: "SHOE-42", quantity: 10 }],
    status: "received",
  }, // sneaky extra field
  { supplierId: "not-a-uuid", expectedDelivery: "15/02/2027", lines: [] },
];

for (const body of samples) {
  const result = CreatePurchaseOrderSchema.safeParse(body);
  if (!result.success) {
    console.log(
      "400 Bad Request:",
      result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    );
  } else {
    console.log("Accepted:", JSON.stringify(result.data)); // print exactly what our code would receive
  }
}
