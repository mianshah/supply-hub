--suppliers ships inventories to warehouse
create table suppliers(
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    name text not null,
    code text unique not null,
    created_at timestamptz NOT NULL DEFAULT now());

--warehouse recieves inventories
create table warehouses(
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    code text unique not null,
    name text not null,
    created_at timestamptz NOT NULL DEFAULT now());

--prodcuts contains info on various producst like shoes and socks etc
create table products(
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    sku text unique not null,
    name text not null,
    created_at timestamptz NOT NULL DEFAULT now()); 

--planner can create PO and send to suppliers thats shipped to warehouses
create table purchase_orders(
    id uuid PRIMARY KEY DEFAULT uuidv7(), 
    supplier_id uuid not null references suppliers(id),
    warehouse_id uuid not null references warehouses(id),
    status text not null DEFAULT 'draft' check(status in('draft',  'submitted',  'confirmed',  'shipped',  'received',  'cancelled')),
    expected_delivery date not null, 
    created_at timestamptz NOT NULL DEFAULT now());

--Purchase Order Lines contains info on PO and Prodcuts. Many PO can have many items 
create table po_lines(
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    purchase_order_id uuid not null references purchase_orders(id),
    product_id uuid not null references products(id),
    quantity integer not null check(quantity > 0),
    created_at timestamptz NOT NULL DEFAULT now());

--Stock Ledger register each update to the inventory either a + or - with reasons 
create table stock_ledger(
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    warehouse_id uuid not null references warehouses(id),
    product_id uuid not null references products(id),
    quantity_change integer not null check(quantity_change <> 0), 
    reason text not null check(reason in ('received','adjustment')),
    po_line_id uuid references po_lines(id),
    created_at timestamptz NOT NULL DEFAULT now());