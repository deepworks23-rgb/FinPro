ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS pending_plan TEXT;

-- Repair any existing pending_approval rows where plan was prematurely promoted
UPDATE subscriptions
SET pending_plan = plan,
    plan = 'free'
WHERE status = 'pending_approval'
  AND pending_plan IS NULL
  AND plan IN ('pro', 'business');
