-- 20261202090000_update_free_trial_card_copy.sql
-- Atualiza a descrição e os benefícios do plano Gratuito (Teste único de 7 dias, até 25 lançamentos)

UPDATE subscription_plans
SET
  description = 'Para experimentar o FinTrack por 7 dias (uso único por utilizador).',
  features = '["Até 25 lançamentos no período de teste", "3 categorias de orçamento", "2 metas financeiras", "Uso único de 7 dias por utilizador"]'::jsonb,
  updated_at = NOW()
WHERE id = 'plan_free' OR slug = 'free';
