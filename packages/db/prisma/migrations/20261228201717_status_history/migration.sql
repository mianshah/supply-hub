-- CreateEnum
CREATE TYPE "party_type" AS ENUM ('planner', 'supplier', 'warehouse');

-- CreateTable
CREATE TABLE "po_status_history" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "purchase_order_id" UUID NOT NULL,
    "from_status" "po_status",
    "to_status" "po_status" NOT NULL,
    "party_type" "party_type" NOT NULL,
    "party_id" UUID,
    "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "po_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "po_status_history_purchase_order_id_idx" ON "po_status_history"("purchase_order_id");

-- AddForeignKey
ALTER TABLE "po_status_history" ADD CONSTRAINT "po_status_history_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Hand-added: who may use the history ----------
-- Only add and read. No UPDATE and no DELETE, so nobody using the app can rewrite the past
GRANT SELECT, INSERT ON po_status_history TO app_user;
-- Guard on, also for the table owner: without a matching policy, nobody sees or adds a row
ALTER TABLE po_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_status_history FORCE ROW LEVEL SECURITY;

-- If you may see the order, you may see its history
CREATE POLICY read_history_of_visible_pos ON po_status_history
FOR SELECT
USING (EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id));

-- You may add a row only for an order you can see, and only under your own name
CREATE POLICY add_history_as_yourself ON po_status_history
FOR INSERT
WITH CHECK (
  EXISTS (SELECT 1 FROM purchase_orders po WHERE po.id = purchase_order_id)
  -- the kind of party in the row must be the kind on the badge
  AND party_type::text = current_setting('app.party_type', true)
  -- the id must match too. A planner has none, and NULL = NULL is never true,
  -- so we use IS NOT DISTINCT FROM: it works like =, but says yes for two NULLs
  AND party_id IS NOT DISTINCT FROM NULLIF(current_setting('app.party_id', true), '')::uuid
);

-- Until now a supplier could only READ its orders. Confirming and shipping change the status
CREATE POLICY supplier_moves_own ON purchase_orders
FOR UPDATE
USING ( -- the row BEFORE the change: its own order, waiting for the supplier
  current_setting('app.party_type', true) = 'supplier'
  AND supplier_id = NULLIF(current_setting('app.party_id', true), '')::uuid
  AND status IN ('submitted', 'confirmed') -- YOUR TURN
)
WITH CHECK ( -- the row AFTER the change: still its own order, and one step further
  current_setting('app.party_type', true) = 'supplier'
  AND supplier_id = NULLIF(current_setting('app.party_id', true), '')::uuid
  AND status IN ('confirmed', 'shipped') -- YOUR TURN
);
