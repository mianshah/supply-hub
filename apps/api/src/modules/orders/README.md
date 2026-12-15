# Orders

- **Owns:** PO, PO lines, PO Status, ASN
- **Does NOT own:** SKU, Iventory, receipts
- **Others reach it via:** orders.getOrderStatus(po), ordres.getASN(asn_no), orders.getUserOrders(user_id)
