UPDATE subscription_plans
SET features = '["Lançamentos ilimitados", "Orçamentos e Metas ilimitados", "Multimoeda em tempo real (MZN & USD)", "Relatórios PDF/CSV com carimbo profissional", "Acesso Web e App instalável no Android", "Suporte prioritário via WhatsApp"]'::jsonb,
    updated_at = NOW()
WHERE slug = 'pro';
