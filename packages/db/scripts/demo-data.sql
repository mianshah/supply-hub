-- packages/db/scripts/demo-data.sql
-- Practice data: 2 suppliers, 2 warehouses, 3 POs. Run it as the admin, never against a real database.
-- The ids are fixed and easy to recognise, so you can type them as badges in psql.

-- The two competitors: 1111... = Fast Feet, 2222... = Lace Works
INSERT INTO suppliers (id, code, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'FFE', 'Fast Feet'),
  ('22222222-2222-2222-2222-222222222222', 'LCW', 'Lace Works');

-- The two warehouses: aaaa... = Berlin, bbbb... = Lyon
INSERT INTO warehouses (id, code, name) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'WH-BER', 'Berlin'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'WH-LYO', 'Lyon');

-- One product is enough: today is about who sees a row, not what is in it
INSERT INTO products (id, sku, name) VALUES
  ('99999999-9999-9999-9999-999999999999', 'SHOE-42', 'Runner 42');

-- Three POs. The id ends in 1, 2 or 3, so you can tell them apart in the output
INSERT INTO purchase_orders (id, supplier_id, warehouse_id, expected_delivery) VALUES
  -- PO 1: Fast Feet delivers to Berlin
  ('00000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-02-01'),
  -- PO 2: Lace Works delivers to Berlin
  ('00000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '2027-02-01'),
  -- PO 3: Fast Feet delivers to Lyon
  ('00000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2027-02-01');

-- One line per PO, with a different quantity each, so a leaked line is easy to spot
INSERT INTO po_lines (purchase_order_id, product_id, quantity) VALUES
  ('00000000-0000-0000-0000-000000000001', '99999999-9999-9999-9999-999999999999', 100),
  ('00000000-0000-0000-0000-000000000002', '99999999-9999-9999-9999-999999999999', 200),
  ('00000000-0000-0000-0000-000000000003', '99999999-9999-9999-9999-999999999999', 300);

-- Stock already in the building: +50 in Berlin, +70 in Lyon
INSERT INTO stock_ledger (warehouse_id, product_id, quantity_change, reason) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '99999999-9999-9999-9999-999999999999', 50, 'adjustment'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '99999999-9999-9999-9999-999999999999', 70, 'adjustment');
