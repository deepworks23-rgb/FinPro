UPDATE subscription_plans
SET price_monthly = 199,
    price_yearly = 2149,
    updated_at = NOW()
WHERE slug = 'pro';
