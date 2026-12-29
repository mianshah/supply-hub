-- CreateTable
CREATE TABLE "shipping_notices" (
    "purchase_order_id" UUID NOT NULL,
    "carrier" TEXT NOT NULL,
    "tracking_number" TEXT NOT NULL,
    "expected_arrival" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipping_notices_pkey" PRIMARY KEY ("purchase_order_id")
);

-- AddForeignKey
ALTER TABLE "shipping_notices" ADD CONSTRAINT "shipping_notices_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Hand-added: who may use the notices ----------
-- Add and read only: a notice is a message that was sent, so nobody rewrites it later
GRANT SELECT, INSERT ON shipping_notices TO app_user;
-- Guard on, also for the table owner: without a matching policy, nobody sees or adds a notice
ALTER TABLE shipping_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipping_notices FORCE ROW LEVEL SECURITY;

-- If you may see the order, you may see its notice. This is how the warehouse learns about the truck
CREATE POLICY read_notice_of_visible_pos ON shipping_notices
FOR SELECT
USING (EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id));

-- Only a supplier sends a notice, and only for an order it can see: its own
CREATE POLICY supplier_adds_notice ON shipping_notices
FOR INSERT
WITH CHECK (
  current_setting('app.party_type', true) = 'supplier'
  AND EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id)
);
