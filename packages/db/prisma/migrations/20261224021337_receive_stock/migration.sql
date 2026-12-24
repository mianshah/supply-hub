-- AlterTable
ALTER TABLE "purchase_orders" ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "receipt_tickets" (
    "purchase_order_id" UUID NOT NULL,
    "ticket" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receipt_tickets_pkey" PRIMARY KEY ("purchase_order_id","ticket")
);

-- AddForeignKey
ALTER TABLE "receipt_tickets" ADD CONSTRAINT "receipt_tickets_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- ---------- Hand-added: who may use the new parts ----------
-- Tickets are only added and read, never changed: a ticket that can be removed protects nothing
GRANT SELECT, INSERT ON receipt_tickets TO app_user;
-- Guard on: without a matching policy, nobody sees or adds a ticket

ALTER TABLE receipt_tickets ENABLE ROW LEVEL SECURITY;
-- The guard checks the table owner too, like on our other tables
ALTER TABLE receipt_tickets FORCE ROW LEVEL SECURITY;
-- A warehouse handles tickets only for POs it can see, so never for another warehouse
CREATE POLICY warehouse_own_tickets ON receipt_tickets
FOR ALL
USING ( -- which existing tickets it may see
current_setting('app.party_type', true) = 'warehouse'
-- the purchase_orders policies decide which POs this finds
AND EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id)
)
WITH CHECK ( -- which new tickets it may add: the same rule
current_setting('app.party_type', true) = 'warehouse'
AND EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id)
);
-- Until now a warehouse could only READ its POs. Receiving must also change the status
CREATE POLICY warehouse_receives_own ON purchase_orders
FOR UPDATE
USING ( -- the row BEFORE the change: its own PO, and already shipped
current_setting('app.party_type', true) = 'warehouse'
AND warehouse_id = NULLIF(current_setting('app.party_id', true), '')::uuid
AND status = 'shipped'
)
WITH CHECK ( -- the row AFTER the change: still its own PO, and received. Nothing else
current_setting('app.party_type', true) = 'warehouse'
AND warehouse_id = NULLIF(current_setting('app.party_id', true), '')::uuid
AND status = 'received'
);