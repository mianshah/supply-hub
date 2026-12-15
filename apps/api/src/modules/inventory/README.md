# Orders

- **Owns:** ... <!-- the data only this context may write -->
  PO, PO lines, PO Status, ASN
- **Does NOT own:** ... <!-- things it must ask another context for -->
  SKU, Iventory, reciepets
- **Others reach it via:** ... <!-- e.g. "public functions in index.ts" -->
  inventory.getPO, inventory.getPOStatus, inventory.getPOASN
