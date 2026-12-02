UPDATE subscription_plans
SET price_monthly = 399,
    price_yearly = 3830,
    updated_at = NOW()
WHERE slug = 'pro';
