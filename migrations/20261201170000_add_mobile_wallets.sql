-- 20261201170000_add_mobile_wallets.sql
-- Adiciona suporte a carteiras móveis (M-Pesa / e-Mola) no workspace do utilizador

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS wallets JSONB NOT NULL DEFAULT '[]'::jsonb;
