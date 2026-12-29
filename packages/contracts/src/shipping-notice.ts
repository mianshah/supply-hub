import { z } from "zod";

// INPUT: what the supplier tells us when the truck leaves
export const ShippingNoticeSchema = z.object({
  // Who drives. trim + min(1), because three spaces are not a name
  carrier: z.string().trim().min(1),
  // The number to follow the truck with. Text, not a number: many contain letters
  trackingNumber: z.string().trim().min(1),
  // The day it should arrive, so the warehouse can plan people for it
  expectedArrival: z.iso.date(),
});
export type ShippingNotice = z.infer<typeof ShippingNoticeSchema>;
