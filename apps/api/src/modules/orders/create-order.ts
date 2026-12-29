// A new order: the order, its lines and the first line in the notebook. All saved, or none
import type { CreatePurchaseOrder } from "@supply-hub/contracts";
import { withParty, type Party } from "@supply-hub/db";
import { ApiError, type FieldError } from "../../api-error.js";

export async function createOrder(party: Party, input: CreatePurchaseOrder) {
  // Only planners order goods. The database guards say the same, but they would give a 500
  if (party.type !== "planner") {
    throw new ApiError(403, "Only the planner can create an order");
  }

  return withParty(party, async (tx) => {
    // Zod only knows that these LOOK like ids. Here we ask if they exist
    const supplier = await tx.supplier.findUnique({ where: { id: input.supplierId } });
    const warehouse = await tx.warehouse.findUnique({ where: { id: input.warehouseId } });
    // One question for all products, instead of one question per line
    const products = await tx.product.findMany({
      where: { sku: { in: input.lines.map((line) => line.sku) } },
    });
    // sku -> our own id, so that we can find each product quickly below
    const idBySku = new Map(products.map((product) => [product.sku, product.id]));

    // Collect ALL mistakes, so the caller doesn't have to try again and again
    const errors: FieldError[] = [];
    if (!supplier) errors.push({ field: "supplierId", message: "This supplier does not exist" });
    if (!warehouse) errors.push({ field: "warehouseId", message: "This warehouse does not exist" });

    // The caller knows products by sku, but the table wants our id
    const lines: { productId: string; quantity: number }[] = [];
    input.lines.forEach((line, index) => {
      const productId = idBySku.get(line.sku);
      if (productId) lines.push({ productId, quantity: line.quantity });
      else errors.push({ field: `lines.${index}.sku`, message: "This product does not exist" });
    });
    // throw leaves the transaction, so nothing is saved
    if (errors.length > 0) throw new ApiError(400, "Some fields are not valid", errors);

    // The order and its lines. No status here: the table starts every order as "draft"
    const order = await tx.purchaseOrder.create({
      data: {
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        expectedDelivery: new Date(input.expectedDelivery), // text becomes a Date for Prisma
        lines: { create: lines }, // Prisma fills in the id of the order for us
      },
    });

    // The first line in the notebook. fromStatus stays empty: a new order comes from nowhere
    await tx.poStatusChange.create({
      data: { purchaseOrderId: order.id, toStatus: order.status, partyType: party.type },
    });
    return order.id;
  });
}
