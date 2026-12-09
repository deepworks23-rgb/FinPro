-- 20261209073000_support_messages_and_promotions.sql
-- Adds real-time Admin <-> User support messaging and admin-controlled festive/Black Friday settings.

CREATE TABLE IF NOT EXISTS support_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('admin', 'user')),
  sender_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'geral',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  is_read_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  is_read_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS support_messages_user_created_idx
  ON support_messages (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS platform_settings (
  id TEXT PRIMARY KEY,
  festive_theme_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  promo_active BOOLEAN NOT NULL DEFAULT FALSE,
  promo_badge TEXT NOT NULL DEFAULT 'Black Friday',
  promo_title TEXT NOT NULL DEFAULT 'Oferta Especial Black Friday',
  promo_monthly_price NUMERIC(12,2) NOT NULL DEFAULT 149,
  promo_yearly_price NUMERIC(12,2) NOT NULL DEFAULT 1599,
  promo_monthly_url TEXT NOT NULL DEFAULT 'https://checkout.escalepay.com/6570575',
  promo_yearly_url TEXT NOT NULL DEFAULT 'https://checkout.escalepay.com/9532687',
  promo_monthly_product_id TEXT NOT NULL DEFAULT '6570575',
  promo_yearly_product_id TEXT NOT NULL DEFAULT '9532687',
  promo_ends_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_settings (id, festive_theme_enabled, promo_active)
VALUES ('default', TRUE, FALSE)
ON CONFLICT (id) DO NOTHING;
