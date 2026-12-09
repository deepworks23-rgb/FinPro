-- 20261209090000_restore_finpro_pessoal_plan.sql
-- Ensures the official FinPro Pessoal (pro) plan is present and active in subscription_plans.

INSERT INTO subscription_plans (
  id, name, slug, description, price_monthly, price_yearly, currency, features, is_popular, is_active, display_order
)
VALUES (
  'plan_pro',
  'FinPro Pessoal',
  'pro',
  'Tudo ilimitado para organizar as suas finanças pessoais e poupança.',
  199,
  2149,
  'MZN',
  '["Lançamentos ilimitados", "Orçamentos e Metas ilimitados", "Multimoeda em tempo real (MZN & USD)", "Relatórios PDF/CSV com carimbo profissional", "Backups na nuvem e restauro (.json)", "Acesso Web e App instalável no Android", "Suporte prioritário via WhatsApp"]'::jsonb,
  TRUE,
  TRUE,
  2
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  currency = EXCLUDED.currency,
  features = EXCLUDED.features,
  is_popular = EXCLUDED.is_popular,
  is_active = EXCLUDED.is_active,
  display_order = EXCLUDED.display_order,
  updated_at = NOW();
