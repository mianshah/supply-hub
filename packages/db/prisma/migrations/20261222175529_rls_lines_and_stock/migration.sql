-- A warehouse must know what is coming, so it can plan the unloading
CREATE POLICY warehouse_reads_incoming ON purchase_orders
FOR SELECT
USING (
-- what kind of party?
current_setting('app.party_type', true) = 'warehouse'
-- which one exactly? 
AND warehouse_id = NULLIF(current_setting('app.party_id', true), '')::uuid);

-- Planners write the orders, so they must be able to add and correct lines
CREATE POLICY planner_all ON po_lines
FOR ALL
USING (current_setting('app.party_type', true) = 'planner') 
WITH CHECK (current_setting('app.party_type', true) = 'planner'); 

-- Lines show what a supplier sells us; a competitor must not see them
CREATE POLICY read_lines_of_visible_pos ON po_lines
FOR SELECT
USING(EXISTS (
SELECT 1 
FROM purchase_orders po
WHERE po.id = purchase_order_id));

-- Planners need stock from every warehouse to decide what to order
CREATE POLICY planner_reads_all ON stock_ledger
FOR SELECT
USING (
current_setting('app.party_type', true) = 'planner');

-- A warehouse works with its own stock only; other sites are not its business
CREATE POLICY warehouse_reads_own ON stock_ledger
FOR SELECT
USING (current_setting('app.party_type', true) = 'warehouse' 
AND 
warehouse_id = NULLIF(current_setting('app.party_id', true), '')::uuid); 

--  A warehouse can create new rows in the ledger to adjust the stock values only for itself
CREATE POLICY warehouse_adds_own ON stock_ledger
FOR INSERT
WITH CHECK (current_setting('app.party_type', true) = 'warehouse' 
AND
warehouse_id = NULLIF(current_setting('app.party_id', true), '')::uuid); 
