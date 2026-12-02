UPDATE subscription_plans
SET price_yearly = 4309,
    updated_at = NOW()
WHERE slug = 'pro';
