# Orders

- **Owns:** ... <!-- the data only this context may write -->
  Products, SKU, Suppliers
- **Does NOT own:** ... <!-- things it must ask another context for -->
  PO, Iventory
- **Others reach it via:** ... <!-- e.g. "public functions in index.ts" -->
  catalog.getSKU(sku_id), catalog.getProducts(status), cataglo.getSupplier(region)
