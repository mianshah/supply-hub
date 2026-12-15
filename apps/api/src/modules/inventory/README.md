- **Owns:** warehouses, the stock ledger, receipts
- **Does NOT own:** POs and their status (Orders), SKUs and suppliers (Catalog)
- **Others reach it via:** inventory.getStockLevel(sku, warehouse),
  inventory.recordReceipt(...)
