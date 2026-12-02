CREATE TABLE IF NOT EXISTS workspace_backups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Backup Manual',
  transactions_count INTEGER NOT NULL DEFAULT 0,
  budgets_count INTEGER NOT NULL DEFAULT 0,
  goals_count INTEGER NOT NULL DEFAULT 0,
  wallets_count INTEGER NOT NULL DEFAULT 0,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS workspace_backups_user_id_created_idx
  ON workspace_backups (user_id, created_at DESC);

UPDATE subscription_plans
SET features = '["Lançamentos ilimitados", "Orçamentos e Metas ilimitados", "Multimoeda em tempo real (MZN & USD)", "Relatórios PDF/CSV com carimbo profissional", "Backups na nuvem e restauro (.json)", "Acesso Web e App instalável no Android", "Suporte prioritário via WhatsApp"]'::jsonb,
    updated_at = NOW()
WHERE slug = 'pro';
