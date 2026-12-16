import { z } from "zod";

export const PurchaseOrderLineSchema = z.object({
  sku: z.string().trim().min(1),
  quantity: z.number().int().positive(),
});

export type PurchaseOrderLine = z.infer<typeof PurchaseOrderLineSchema>;
