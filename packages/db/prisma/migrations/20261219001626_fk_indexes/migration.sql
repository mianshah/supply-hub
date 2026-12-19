-- CreateIndex
CREATE INDEX "po_lines_purchase_order_id_idx" ON "po_lines"("purchase_order_id");

-- CreateIndex
CREATE INDEX "po_lines_product_id_idx" ON "po_lines"("product_id");

-- CreateIndex
CREATE INDEX "purchase_orders_supplier_id_idx" ON "purchase_orders"("supplier_id");

-- CreateIndex
CREATE INDEX "purchase_orders_warehouse_id_idx" ON "purchase_orders"("warehouse_id");

-- CreateIndex
CREATE INDEX "stock_ledger_warehouse_id_product_id_idx" ON "stock_ledger"("warehouse_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_ledger_product_id_idx" ON "stock_ledger"("product_id");

-- CreateIndex
CREATE INDEX "stock_ledger_po_line_id_idx" ON "stock_ledger"("po_line_id");
