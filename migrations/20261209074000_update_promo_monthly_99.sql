-- 20261209074000_update_promo_monthly_99.sql
-- Updates default Black Friday monthly promotional price from 149 MT to 99 MT.

ALTER TABLE platform_settings
  ALTER COLUMN promo_monthly_price SET DEFAULT 99;

UPDATE platform_settings
SET promo_monthly_price = 99,
    updated_at = NOW()
WHERE id = 'default'
  AND promo_monthly_price = 149;
