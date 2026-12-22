-- This is an empty migration.-- ---------- 1. The login the app will use ----------
-- Roles belong to the whole Postgres server, not to one database. Prisma replays every migration
-- in a temporary copy (the "shadow database") on the same server, so a plain CREATE ROLE
-- would fail there with "role already exists". Hence: create it only if it's missing.
DO $$
BEGIN
IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
CREATE ROLE app_user LOGIN; -- no password here: this file goes into Git (constitution, principle 1)
END IF;
END
$$;
-- ---------- 2. GRANT: which tables may app_user use at all? ----------
-- Reference lists: the app only reads them for now
GRANT SELECT ON suppliers, warehouses, products TO app_user;
-- Orders: everything a planner needs; the policies below decide which rows
GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_orders, po_lines TO app_user;
-- Stock history is append-only (principle 5): no UPDATE and no DELETE, for anyone using the app
GRANT SELECT, INSERT ON stock_ledger TO app_user;
-- ---------- 3. Put the guard next to all three boxes ----------
-- No policy yet = default deny, so a table we forget shows zero rows instead of leaking
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_ledger ENABLE ROW LEVEL SECURITY;
-- FORCE: the guard now checks the table owner too (experiment 4: owners normally walk past)
ALTER TABLE purchase_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE po_lines FORCE ROW LEVEL SECURITY;
ALTER TABLE stock_ledger FORCE ROW LEVEL SECURITY;
-- ---------- 4. The rules for purchase_orders ----------
-- Planner: works on every PO. FOR ALL = this rule counts for reading, adding, changing and deleting
CREATE POLICY planner_all ON purchase_orders
FOR ALL
USING (current_setting('app.party_type', true) = 'planner') -- which existing rows: all of them
WITH CHECK (current_setting('app.party_type', true) = 'planner'); -- which new rows: any, if you're a planner
-- Supplier: reads its own POs. FOR SELECT = this rule counts for reading only
CREATE POLICY supplier_reads_own ON purchase_orders
FOR SELECT
USING (
-- badge, part 1: is a supplier asking?
current_setting('app.party_type', true) = 'supplier'
-- badge, part 2: is it THIS supplier? NULLIF turns a blank badge ('') into NULL,
-- because ''::uuid is an error, while NULL simply matches nothing
AND supplier_id = NULLIF(current_setting('app.party_id', true), '')::uuid
);