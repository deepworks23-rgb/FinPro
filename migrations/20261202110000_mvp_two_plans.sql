-- MVP phase: keep only Gratuito (free) and FinPro Pessoal (pro) active.
-- Plano Business will launch after reaching 100 active recurring users.
UPDATE subscription_plans
SET is_active = FALSE,
    updated_at = NOW()
WHERE slug = 'business';

UPDATE subscription_plans
SET features = '["Lançamentos ilimitados", "Orçamentos e Metas ilimitados", "Multimoeda em tempo real (MZN & USD)", "Relatórios PDF/CSV com carimbo profissional", "Sincronização em nuvem e APK Android", "Suporte prioritário via WhatsApp"]'::jsonb,
    updated_at = NOW()
WHERE slug = 'pro';
