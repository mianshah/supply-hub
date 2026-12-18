-- db/model-draft.sql
-- Hand-written draft of the Supply Hub data model.
-- Purpose: compare it with the SQL that Prisma generates (Day 5), so we can see what Prisma does for us.
-- Tables are created parents first, because a foreign key can only point at a table that already exists.

-- Catalog: companies that receive POs from Adidas planners and ship goods to warehouses
CREATE TABLE suppliers (
    id uuid PRIMARY KEY DEFAULT uuidv7(),  -- stable identity: names and codes can change, the id never does, so links from other tables stay valid; uuidv7 is time-ordered, which keeps the index compact
    name text NOT NULL,                    -- shown to planners on screens and POs; a supplier with no name can't be recognized
    code text NOT NULL UNIQUE,             -- short supplier code used on documents; UNIQUE so two suppliers can't share one
    created_at timestamptz NOT NULL DEFAULT now()  -- when the row was added; used for ordering and audits; timestamptz stores the exact moment, whatever the time zone
);

-- Catalog: Adidas sites that receive shipped goods and hold stock
CREATE TABLE warehouses (
    id uuid PRIMARY KEY DEFAULT uuidv7(),  -- stable identity that POs and ledger rows link to, even if the warehouse is renamed
    code text NOT NULL UNIQUE,             -- warehouse code used on documents; UNIQUE so two warehouses can't share one
    name text NOT NULL,                    -- shown to planners when they pick a delivery site; an empty name can't be recognized
    created_at timestamptz NOT NULL DEFAULT now()  -- when the row was added; used for ordering and audits
);

-- Catalog: the items Adidas orders (shoes, socks, ...)
CREATE TABLE products (
    id uuid PRIMARY KEY DEFAULT uuidv7(),  -- stable identity that PO lines and ledger rows link to
    sku text NOT NULL UNIQUE,              -- stock keeping unit, the product code planners and suppliers write on orders; UNIQUE so a SKU always means exactly one product
    name text NOT NULL,                    -- human-readable name shown next to the SKU; an empty name can't be recognized
    created_at timestamptz NOT NULL DEFAULT now()  -- when the row was added; used for ordering and audits
);

-- Orders: a planner's order to one supplier, delivered to one warehouse
CREATE TABLE purchase_orders (
    id uuid PRIMARY KEY DEFAULT uuidv7(),                       -- stable identity that PO lines link to
    supplier_id uuid NOT NULL REFERENCES suppliers(id),         -- who must fulfil the order; NOT NULL because a PO without a supplier can't be sent; the FK blocks links to suppliers that don't exist
    warehouse_id uuid NOT NULL REFERENCES warehouses(id),       -- where the goods must arrive; NOT NULL because a PO needs a delivery site
    -- the same 6 values as the Zod status enum in packages/contracts: the database is the last line of defense if a bug or a script skips the API
    -- DEFAULT 'draft' because every new PO starts as a draft, whoever inserts it
    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'submitted', 'confirmed', 'shipped', 'received', 'cancelled')),
    expected_delivery date NOT NULL,                            -- the date the supplier promised; the warehouse plans receiving around it
    created_at timestamptz NOT NULL DEFAULT now()               -- when the PO was created; used for ordering and audits
);

-- Orders: junction table between purchase_orders and products
-- one PO has many lines, and one product appears on many POs (many-to-many)
CREATE TABLE po_lines (
    id uuid PRIMARY KEY DEFAULT uuidv7(),                                -- stable identity that "received" ledger rows link to
    purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id),      -- the PO this line belongs to; NOT NULL so no orphan line can exist that belongs to no order
    product_id uuid NOT NULL REFERENCES products(id),                    -- what is being ordered; a line without a product would order nothing
    quantity integer NOT NULL CHECK (quantity > 0),                      -- how many units; > 0 matches Zod .int().positive(), because ordering 0 or -5 shoes makes no sense
    created_at timestamptz NOT NULL DEFAULT now()                        -- when the line was added; used for ordering and audits
);

-- Inventory: append-only record of every stock change (rows are added, never updated)
-- current stock = SUM(quantity_change) per warehouse and product
CREATE TABLE stock_ledger (
    id uuid PRIMARY KEY DEFAULT uuidv7(),                    -- stable identity of one stock movement
    warehouse_id uuid NOT NULL REFERENCES warehouses(id),    -- whose stock this row changes; stock is always counted per warehouse
    product_id uuid NOT NULL REFERENCES products(id),        -- which product's stock changes
    quantity_change integer NOT NULL CHECK (quantity_change <> 0),  -- + adds stock, - removes it; a 0 row would record nothing and only clutter the history
    reason text NOT NULL CHECK (reason IN ('received', 'adjustment')),  -- every change must be explainable in an audit; a fixed list lets reports group by reason, and a typo like 'recieved' is rejected
    po_line_id uuid REFERENCES po_lines(id),                 -- links a 'received' row to the PO line it fulfils; nullable ON PURPOSE: an adjustment (damaged goods, a recount) comes from no PO line
    created_at timestamptz NOT NULL DEFAULT now()            -- when the movement happened; used for ordering and audits
);