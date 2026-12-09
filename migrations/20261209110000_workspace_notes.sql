-- 20261209110000_workspace_notes.sql
-- Adds personal notes and shopping lists storage to user workspaces.

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS notes JSONB NOT NULL DEFAULT '[]'::jsonb;
