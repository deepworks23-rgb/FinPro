ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS custom_categories JSONB NOT NULL DEFAULT '{"income":[],"expense":[]}'::jsonb;
