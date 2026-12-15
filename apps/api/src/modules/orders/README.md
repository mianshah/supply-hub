# Orders

- **Owns:** ... <!-- the data only this context may write -->
  Wearhouse, Inventory, stock ledger , reciepets
- **Does NOT own:** ... <!-- things it must ask another context for -->
  PO, PO Status, SKU
- **Others reach it via:** ... <!-- e.g. "public functions in index.ts" -->
  ordres.getWearhouse, orders.GetSockLedger, order.getReciepets
