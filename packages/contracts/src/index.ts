type PurchaseOrder = {
  id: string;
  status: string;
  lines: number[];
};

const orders: PurchaseOrder[] = [];
const po = orders.find((o) => o.id === "PO-1");
if (!po) {
  console.log("PO-1 not found!");
} else {
  console.log(po.status);
}
