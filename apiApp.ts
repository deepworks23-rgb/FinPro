import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ensureDbInitialized, getPool, isDatabaseConfigured } from './db.js';
import { LoginRateLimiter } from './rateLimit.js';
import { isValidAddressText } from './src/utils/address.js';
import { computeTrialDaysRemaining } from './src/utils/trial.js';
import {
  deleteObject,
  getPresignedObjectUrl,
  isStorageConfigured,
  S3_BUCKET,
  uploadObject,
} from './storage.js';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface StoredUser {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  email: string;
  emailNormalized: string;
  address: string;
  avatarDataUrl: string;
  avatarS3Key: string;
  passwordHash: string;
  acceptedTermsAt: string;
  isDemo: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  trialUsed: boolean;
  trialStartedAt?: string | null;
  trialEndedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredSupportTicket {
  id: string;
  code: string;
  userId: string;
  userName: string;
  userPhone: string;
  userEmail: string;
  subject: string;
  category: string;
  contactChannel: string;
  message: string;
  status: 'aberto' | 'em_andamento' | 'resolvido';
  createdAt: string;
}

export type SubscriptionPlan = 'free' | 'pro' | 'business';
export type SubscriptionStatus = 'trialing' | 'pending_approval' | 'active' | 'past_due' | 'canceled';

export interface StoredSubscription {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  pendingPlan?: SubscriptionPlan | null;
  status: SubscriptionStatus;
  billingCycle: 'monthly' | 'yearly';
  currency: 'MZN' | 'USD';
  pricePaid: number;
  paymentMethod: string;
  paymentPhone: string;
  paymentReference: string;
  startedAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  trialUsed?: boolean;
  isTrialExpired?: boolean;
  daysRemaining?: number;
  serverNow?: string;
}

export interface PlanLimits {
  maxTransactionsPerMonth: number;
  maxBudgets: number;
  maxGoals: number;
  canExportPdf: boolean;
  canExportCsv: boolean;
  multiCurrency: boolean;
  prioritySupport: boolean;
  canUseBackups: boolean;
}

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimits> = {
  free: {
    maxTransactionsPerMonth: 25,
    maxBudgets: 3,
    maxGoals: 2,
    canExportPdf: true,
    canExportCsv: true,
    multiCurrency: false,
    prioritySupport: false,
    canUseBackups: false,
  },
  pro: {
    maxTransactionsPerMonth: 999999,
    maxBudgets: 999999,
    maxGoals: 999999,
    canExportPdf: true,
    canExportCsv: true,
    multiCurrency: true,
    prioritySupport: true,
    canUseBackups: true,
  },
  business: {
    maxTransactionsPerMonth: 999999,
    maxBudgets: 999999,
    maxGoals: 999999,
    canExportPdf: true,
    canExportCsv: true,
    multiCurrency: true,
    prioritySupport: true,
    canUseBackups: true,
  },
};

export function getEffectiveSubscriptionPlan(
  sub: Pick<StoredSubscription, 'plan' | 'status' | 'isTrialExpired'>
): SubscriptionPlan {
  if (sub.isTrialExpired) return 'free';
  if ((sub.plan === 'pro' || sub.plan === 'business') && sub.status === 'active') {
    return sub.plan;
  }
  return 'free';
}

interface AlertSettingsShape {
  lowBalanceThreshold: number;
  negativeAlertThreshold: number;
  enableBudgetAlerts: boolean;
  enableGoalAlerts: boolean;
  enableLowBalanceAlerts: boolean;
  enablePendingAlerts: boolean;
}

interface CustomCategoriesShape {
  income: string[];
  expense: string[];
}

interface StoredWorkspace {
  transactions: unknown[];
  budgets: unknown[];
  goals: unknown[];
  wallets: unknown[];
  debts: unknown[];
  notes: unknown[];
  customCategories: CustomCategoriesShape;
  currency: 'MZN' | 'USD';
  isBalanceHidden: boolean;
  alertSettings: AlertSettingsShape;
  readAlertSignatures: string[];
  updatedAt: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authTokenId?: string;
}

const DEFAULT_ALERT_SETTINGS: AlertSettingsShape = {
  lowBalanceThreshold: 5000,
  negativeAlertThreshold: 0,
  enableBudgetAlerts: true,
  enableGoalAlerts: true,
  enableLowBalanceAlerts: true,
  enablePendingAlerts: true,
};

function sanitizeCustomCategories(raw: unknown): CustomCategoriesShape {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cleanList = (arr: unknown): string[] =>
    Array.isArray(arr)
      ? Array.from(
          new Set(
            arr
              .filter((x): x is string => typeof x === 'string')
              .map((s) => s.trim())
              .filter((s) => s.length > 0 && s.length <= 40)
          )
        )
      : [];
  return {
    income: cleanList(obj.income),
    expense: cleanList(obj.expense),
  };
}

function createEmptyWorkspace(): StoredWorkspace {
  return {
    transactions: [],
    budgets: [],
    goals: [],
    wallets: [],
    debts: [],
    notes: [],
    customCategories: { income: [], expense: [] },
    currency: 'MZN',
    isBalanceHidden: false,
    alertSettings: { ...DEFAULT_ALERT_SETTINGS },
    readAlertSignatures: [],
    updatedAt: new Date().toISOString(),
  };
}

function rowToUser(row: Record<string, unknown>): StoredUser {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone),
    phoneNormalized: String(row.phone_normalized),
    email: String(row.email ?? ''),
    emailNormalized: String(row.email_normalized ?? ''),
    address: String(row.address),
    avatarDataUrl: String(row.avatar_data_url ?? ''),
    avatarS3Key: String(row.avatar_s3_key ?? ''),
    passwordHash: String(row.password_hash),
    acceptedTermsAt: new Date(String(row.accepted_terms_at)).toISOString(),
    isDemo: Boolean(row.is_demo),
    isAdmin: Boolean(row.is_admin),
    isSuspended: Boolean(row.is_suspended),
    trialUsed: Boolean(row.trial_used),
    trialStartedAt: row.trial_started_at ? new Date(String(row.trial_started_at)).toISOString() : null,
    trialEndedAt: row.trial_ended_at ? new Date(String(row.trial_ended_at)).toISOString() : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function rowToWorkspace(row: Record<string, unknown>): StoredWorkspace {
  const rawSettings =
    row.alert_settings && typeof row.alert_settings === 'object'
      ? (row.alert_settings as Partial<AlertSettingsShape>)
      : {};
  return {
    transactions: Array.isArray(row.transactions) ? row.transactions : [],
    budgets: Array.isArray(row.budgets) ? row.budgets : [],
    goals: Array.isArray(row.goals) ? row.goals : [],
    wallets: Array.isArray(row.wallets) ? row.wallets : [],
    debts: Array.isArray(row.debts) ? row.debts : [],
    notes: Array.isArray(row.notes) ? row.notes : [],
    customCategories: sanitizeCustomCategories(row.custom_categories),
    currency: row.currency === 'USD' ? 'USD' : 'MZN',
    isBalanceHidden: Boolean(row.is_balance_hidden),
    alertSettings: {
      ...DEFAULT_ALERT_SETTINGS,
      ...rawSettings,
    },
    readAlertSignatures: Array.isArray(row.read_alert_signatures)
      ? row.read_alert_signatures.filter((x): x is string => typeof x === 'string')
      : [],
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function rowToSupportTicket(row: Record<string, unknown>): StoredSupportTicket {
  const rawStatus = String(row.status ?? 'aberto');
  const status: StoredSupportTicket['status'] =
    rawStatus === 'resolvido' || rawStatus === 'fechado'
      ? 'resolvido'
      : rawStatus === 'em_andamento'
        ? 'em_andamento'
        : 'aberto';
  return {
    id: String(row.id),
    code: String(row.code),
    userId: String(row.user_id),
    userName: String(row.user_name),
    userPhone: String(row.user_phone),
    userEmail: String(row.user_email ?? ''),
    subject: String(row.subject),
    category: String(row.category),
    contactChannel: String(row.contact_channel),
    message: String(row.message),
    status,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function rowToSubscription(
  row: Record<string, unknown>,
  now: Date = new Date()
): StoredSubscription {
  const rawStatus = String(row.status ?? '');
  let status: SubscriptionStatus = 'active';
  if (
    rawStatus === 'trialing' ||
    rawStatus === 'pending_approval' ||
    rawStatus === 'past_due' ||
    rawStatus === 'canceled'
  ) {
    status = rawStatus;
  }
  const plan = (row.plan === 'pro' || row.plan === 'business' ? row.plan : 'free') as SubscriptionPlan;
  const pendingPlan = (
    row.pending_plan === 'pro' || row.pending_plan === 'business' || row.pending_plan === 'free'
      ? row.pending_plan
      : null
  ) as SubscriptionPlan | null;
  const startedAt = new Date(String(row.started_at)).toISOString();
  const expiresAt = row.expires_at ? new Date(String(row.expires_at)).toISOString() : null;
  const nowMs = now.getTime();
  const expireMs = expiresAt ? new Date(expiresAt).getTime() : null;

  const isExpiredByTime =
    expireMs !== null &&
    expireMs <= nowMs &&
    (plan === 'free' || status === 'active' || status === 'trialing' || status === 'pending_approval');

  const isTrialExpired =
    status === 'past_due' || status === 'canceled' || isExpiredByTime;

  const daysRemaining = computeTrialDaysRemaining(expireMs !== null ? new Date(expireMs) : null, now);

  return {
    id: String(row.id),
    userId: String(row.user_id),
    plan,
    pendingPlan,
    status:
      isExpiredByTime && status !== 'past_due' && status !== 'pending_approval'
        ? 'past_due'
        : status,
    billingCycle: row.billing_cycle === 'yearly' ? 'yearly' : 'monthly',
    currency: row.currency === 'USD' ? 'USD' : 'MZN',
    pricePaid: Number(row.price_paid ?? 0),
    paymentMethod: String(row.payment_method ?? 'free'),
    paymentPhone: String(row.payment_phone ?? ''),
    paymentReference: String(row.payment_reference ?? ''),
    startedAt,
    expiresAt,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
    isTrialExpired,
    daysRemaining,
    serverNow: now.toISOString(),
  };
}

async function ensureSubscription(userId: string): Promise<StoredSubscription> {
  const pool = getPool();
  const defaultSubId = `sub_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Check if subscription already exists for this user
  const existingRes = await pool.query(`SELECT * FROM subscriptions WHERE user_id = $1`, [userId]);
  if (existingRes.rows[0]) {
    const sub = rowToSubscription(existingRes.rows[0], now);

    // Enforce strict 7-day ceiling on free plan using server clock
    if (sub.plan === 'free') {
      const startedMs = new Date(sub.startedAt).getTime();
      const maxTrialEnd = new Date(startedMs + 7 * 24 * 60 * 60 * 1000);
      const currentExpireMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : null;

      if (currentExpireMs === null || currentExpireMs > maxTrialEnd.getTime()) {
        const clampedIso = maxTrialEnd.toISOString();
        const nextStatus: SubscriptionStatus =
          maxTrialEnd.getTime() <= now.getTime() ? 'past_due' : 'trialing';
        await pool.query(
          `UPDATE subscriptions SET expires_at = $1, status = $2, updated_at = NOW() WHERE id = $3`,
          [clampedIso, nextStatus, sub.id]
        );
        sub.expiresAt = clampedIso;
        sub.status = nextStatus;
        sub.isTrialExpired = nextStatus === 'past_due';
        sub.daysRemaining = computeTrialDaysRemaining(maxTrialEnd, now);
      } else if (
        (sub.status === 'trialing' || sub.status === 'active') &&
        currentExpireMs <= now.getTime()
      ) {
        await pool.query(
          `UPDATE subscriptions SET status = 'past_due', updated_at = NOW() WHERE id = $1`,
          [sub.id]
        );
        sub.status = 'past_due';
        sub.isTrialExpired = true;
        sub.daysRemaining = 0;
      } else if (sub.status === 'active' && currentExpireMs > now.getTime()) {
        await pool.query(
          `UPDATE subscriptions SET status = 'trialing', updated_at = NOW() WHERE id = $1`,
          [sub.id]
        );
        sub.status = 'trialing';
      }
    } else if (
      sub.status === 'active' &&
      sub.expiresAt &&
      new Date(sub.expiresAt).getTime() <= now.getTime()
    ) {
      await pool.query(
        `UPDATE subscriptions SET status = 'past_due', updated_at = NOW() WHERE id = $1`,
        [sub.id]
      );
      sub.status = 'past_due';
      sub.isTrialExpired = true;
      sub.daysRemaining = 0;
    }

    return sub;
  }

  // 2. Retrieve user flags
  const userRes = await pool.query(
    `SELECT is_admin, phone_normalized, trial_used FROM users WHERE id = $1`,
    [userId]
  );
  const user = userRes.rows[0];
  const isAdmin = Boolean(user?.is_admin);
  const phoneNormalized = String(user?.phone_normalized ?? '');
  const trialUsedFlag = Boolean(user?.trial_used);

  // If user is admin, provide full business access without trial restriction
  if (isAdmin) {
    await pool.query(
      `INSERT INTO subscriptions (
        id, user_id, plan, status, billing_cycle, currency, price_paid, payment_method, payment_phone, payment_reference, started_at, expires_at, created_at, updated_at
      ) VALUES ($1, $2, 'business', 'active', 'yearly', 'MZN', 0, 'admin', '', '', $3, NULL, $3, $3)
      ON CONFLICT (user_id) DO NOTHING`,
      [defaultSubId, userId, nowIso]
    );
    const res = await pool.query(`SELECT * FROM subscriptions WHERE user_id = $1`, [userId]);
    return rowToSubscription(res.rows[0]);
  }

  // Anti-fraud check: Check permanent audit log by phone_normalized
  let hasUsedTrial = trialUsedFlag;
  if (!hasUsedTrial && phoneNormalized) {
    const auditCheck = await pool.query(
      `SELECT 1 FROM trial_audit_log WHERE phone_normalized = $1 LIMIT 1`,
      [phoneNormalized]
    );
    if (auditCheck.rows.length > 0) {
      hasUsedTrial = true;
    }
  }

  if (hasUsedTrial) {
    // Trial was already consumed! The free plan starts as past_due (blocked)
    await pool.query(
      `INSERT INTO subscriptions (
        id, user_id, plan, status, billing_cycle, currency, price_paid, payment_method, payment_phone, payment_reference, started_at, expires_at, created_at, updated_at
      ) VALUES ($1, $2, 'free', 'past_due', 'monthly', 'MZN', 0, 'free', '', '', $3, $3, $3, $3)
      ON CONFLICT (user_id) DO NOTHING`,
      [defaultSubId, userId, nowIso]
    );
    await pool.query(`UPDATE users SET trial_used = TRUE WHERE id = $1`, [userId]);
  } else {
    // Automatic 7-Day Trial Activation!
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await pool.query(
      `INSERT INTO subscriptions (
        id, user_id, plan, status, billing_cycle, currency, price_paid, payment_method, payment_phone, payment_reference, started_at, expires_at, created_at, updated_at
      ) VALUES ($1, $2, 'free', 'trialing', 'monthly', 'MZN', 0, 'free', '', '', $3, $4, $3, $3)
      ON CONFLICT (user_id) DO NOTHING`,
      [defaultSubId, userId, nowIso, expiresAt]
    );

    // Save into permanent audit log
    const auditId = `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    await pool.query(
      `INSERT INTO trial_audit_log (id, user_id, phone_normalized, started_at, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $4)
       ON CONFLICT DO NOTHING`,
      [auditId, userId, phoneNormalized, nowIso, expiresAt]
    );

    // Mark trial as used on user
    await pool.query(
      `UPDATE users SET trial_used = TRUE, trial_started_at = $1, trial_ended_at = $2 WHERE id = $3`,
      [nowIso, expiresAt, userId]
    );
  }

  const res = await pool.query(`SELECT * FROM subscriptions WHERE user_id = $1`, [userId]);
  if (res.rows[0]) {
    return rowToSubscription(res.rows[0]);
  }
  return {
    id: defaultSubId,
    userId,
    plan: 'free',
    status: hasUsedTrial ? 'past_due' : 'trialing',
    billingCycle: 'monthly',
    currency: 'MZN',
    pricePaid: 0,
    paymentMethod: 'free',
    paymentPhone: '',
    paymentReference: '',
    startedAt: nowIso,
    expiresAt: hasUsedTrial ? nowIso : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

async function ensureWorkspace(userId: string): Promise<StoredWorkspace> {
  const pool = getPool();
  const empty = createEmptyWorkspace();
  await pool.query(
    `INSERT INTO workspaces (
      user_id, transactions, budgets, goals, wallets, debts, notes, custom_categories, currency, is_balance_hidden, alert_settings, read_alert_signatures, updated_at
    ) VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10, $11::jsonb, $12::jsonb, $13)
    ON CONFLICT (user_id) DO NOTHING`,
    [
      userId,
      JSON.stringify(empty.transactions),
      JSON.stringify(empty.budgets),
      JSON.stringify(empty.goals),
      JSON.stringify(empty.wallets),
      JSON.stringify(empty.debts),
      JSON.stringify(empty.notes),
      JSON.stringify(empty.customCategories),
      empty.currency,
      empty.isBalanceHidden,
      JSON.stringify(empty.alertSettings),
      JSON.stringify(empty.readAlertSignatures),
      empty.updatedAt,
    ]
  );

  const res = await pool.query(
    `SELECT user_id, transactions, budgets, goals, wallets, debts, notes, custom_categories, currency, is_balance_hidden, alert_settings, read_alert_signatures, updated_at
     FROM workspaces
     WHERE user_id = $1`,
    [userId]
  );
  return res.rows[0] ? rowToWorkspace(res.rows[0]) : empty;
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.length === 9 && /^8[2-7]/.test(digits)) {
    return `258${digits}`;
  }
  return digits;
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signTokenId(tokenId: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(tokenId).digest('hex');
}

async function createSessionToken(userId: string): Promise<string> {
  const pool = getPool();
  const now = Date.now();
  await pool.query('DELETE FROM sessions WHERE expires_at <= $1', [now]);

  const tokenId = crypto.randomBytes(24).toString('hex');
  const expiresAt = now + SESSION_TTL_MS;
  await pool.query(
    'INSERT INTO sessions (token_id, user_id, created_at, expires_at) VALUES ($1, $2, $3, $4)',
    [tokenId, userId, now, expiresAt]
  );

  return `${tokenId}.${signTokenId(tokenId)}`;
}

async function verifySessionToken(
  token: string
): Promise<{ tokenId: string; user: StoredUser } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [tokenId, sig] = parts;
  if (!tokenId || !sig || sig.length !== 64) return null;

  const expectedSig = signTokenId(tokenId);
  const sigBuf = Buffer.from(sig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  const now = Date.now();
  const res = await getPool().query(
    `SELECT u.*
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_id = $1 AND s.expires_at > $2`,
    [tokenId, now]
  );
  if (!res.rows[0]) return null;
  return { tokenId, user: rowToUser(res.rows[0]) };
}

async function sanitizeUser(user: StoredUser) {
  let avatarDataUrl = user.avatarDataUrl;
  if (
    user.avatarS3Key &&
    user.avatarS3Key.startsWith(`avatars/${user.id}/`) &&
    isStorageConfigured()
  ) {
    try {
      avatarDataUrl = await getPresignedObjectUrl(user.avatarS3Key, 3600);
    } catch (err) {
      console.error('Failed to presign avatar URL:', err);
    }
  }

  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    address: user.address,
    avatarDataUrl,
    isDemo: user.isDemo,
    isAdmin: user.isAdmin,
    isSuspended: user.isSuspended,
    trialUsed: Boolean(user.trialUsed),
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
  };
}

function parseAvatarDataUrl(
  val: string
): { valid: boolean; ext?: string; mime?: string; buffer?: Buffer } {
  if (val === '') return { valid: true };
  if (val.length > 350_000) return { valid: false };
  const match = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(val);
  if (!match) return { valid: false };
  const mime = match[1];
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  return {
    valid: true,
    mime,
    ext,
    buffer: Buffer.from(match[3], 'base64'),
  };
}

function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada. Faça login para continuar.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = await verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Entre novamente.' });
    return;
  }
  req.authUser = verified.user;
  req.authTokenId = verified.tokenId;
  next();
});

const requireAdmin = asyncHandler(async (req, res, next) => {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  const adminPhone = (process.env.ADMIN_PHONE ?? '').replace(/\D/g, '');
  const adminEmail = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const isEnvAdmin =
    (adminPhone && user.phoneNormalized === adminPhone) ||
    (adminEmail && user.emailNormalized === adminEmail);

  // Only real admins or configured env admins may access admin routes
  if (!user.isAdmin && !isEnvAdmin) {
    res.status(403).json({
      error: 'Acesso negado. Apenas administradores do FinTrack SaaS podem aceder a esta área.',
    });
    return;
  }
  next();
});

const ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'capacitor://localhost',
  'https://fin-pro-livid.vercel.app',
]);

/**
 * Creates the Express application with all FinTrack `/api/*` routes and security middleware.
 */
export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  const loginRateLimiter = new LoginRateLimiter();

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.use(
    '/api',
    asyncHandler(async (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Vary', 'Authorization');
      if (!isDatabaseConfigured()) {
        res.status(503).json({
          error: 'Banco de dados Neon não configurado no servidor (variável DATABASE_URL em falta).',
        });
        return;
      }
      await ensureDbInitialized();
      next();
    })
  );

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      await getPool().query('SELECT 1');
      res.json({
        ok: true,
        database: 'neon-postgres',
        storageConfigured: isStorageConfigured(),
        bucket: S3_BUCKET,
      });
    })
  );

  // Register a real user account
  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const body = req.body as Record<string, unknown>;
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
      const email = typeof body?.email === 'string' ? body.email.trim() : '';
      const address = typeof body?.address === 'string' ? body.address.trim() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      const confirmPassword =
        typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
      const acceptedTerms = body?.acceptedTerms === true;

      if (name.length < 2 || name.length > 100) {
        res.status(400).json({ error: 'Informe o seu nome completo (mínimo 2 caracteres).' });
        return;
      }

      const phoneNormalized = normalizePhone(phone);
      if (phoneNormalized.length < 9 || phoneNormalized.length > 15) {
        res.status(400).json({
          error:
            'Informe um número de telemóvel válido (mínimo 9 dígitos, ex: +258 84 123 4567).',
        });
        return;
      }

      if (email && (!isValidEmailFormat(email) || email.length > 120)) {
        res.status(400).json({ error: 'O e-mail informado não é válido.' });
        return;
      }

      if (!isValidAddressText(address)) {
        res.status(400).json({
          error:
            'Informe um endereço válido (ex: Bairro Polana, Maputo Cidade), com pelo menos 5 caracteres e letras reais.',
        });
        return;
      }

      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
        return;
      }

      if (password !== confirmPassword) {
        res.status(400).json({ error: 'A senha e a confirmação de senha não coincidem.' });
        return;
      }

      if (!acceptedTerms) {
        res.status(400).json({
          error: 'É obrigatório concordar com os Termos de Uso e Política de Privacidade.',
        });
        return;
      }

      const emailNormalized = email.toLowerCase();

      const existingPhone = await pool.query(
        'SELECT id FROM users WHERE phone_normalized = $1 LIMIT 1',
        [phoneNormalized]
      );
      if (existingPhone.rows.length > 0) {
        res.status(409).json({ error: 'Este número de telemóvel já está cadastrado.' });
        return;
      }

      if (emailNormalized) {
        const existingEmail = await pool.query(
          'SELECT id FROM users WHERE email_normalized = $1 LIMIT 1',
          [emailNormalized]
        );
        if (existingEmail.rows.length > 0) {
          res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const userId = `usr_${crypto.randomUUID()}`;
      const passwordHash = hashPassword(password);

      const userRes = await pool.query(
        `INSERT INTO users (
          id, name, phone, phone_normalized, email, email_normalized, address,
          avatar_data_url, avatar_s3_key, password_hash, accepted_terms_at, is_demo, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, '', '', $8, $9, FALSE, $9, $9)
        RETURNING *`,
        [
          userId,
          name,
          phone,
          phoneNormalized,
          email,
          emailNormalized,
          address,
          passwordHash,
          nowIso,
        ]
      );

      const newUser = rowToUser(userRes.rows[0]);
      const workspace = await ensureWorkspace(userId);
      const subscription = await ensureSubscription(userId);
      const token = await createSessionToken(userId);

      res.status(201).json({
        token,
        user: await sanitizeUser(newUser),
        workspace,
        subscription,
      });
    })
  );

  // Real login via phone number OR email + password
  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const body = req.body as Record<string, unknown>;
      const identifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
      const password = typeof body?.password === 'string' ? body.password : '';

      if (!identifier || !password) {
        res.status(400).json({ error: 'Informe o número/e-mail e a sua senha.' });
        return;
      }

      const clientIp = req.ip || req.socket.remoteAddress || '';
      const rateCheck = loginRateLimiter.check(identifier, clientIp);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
        res.status(429).json({
          error: 'Muitas tentativas falhadas. Aguarde alguns minutos antes de tentar novamente.',
        });
        return;
      }

      const lower = identifier.toLowerCase();
      const normPhone = normalizePhone(identifier);

      const userRes = await pool.query(
        `SELECT *
         FROM users
         WHERE (email_normalized <> '' AND email_normalized = $1)
            OR ($2 <> '' AND LENGTH($2) >= 9 AND phone_normalized = $2)
         LIMIT 1`,
        [lower, normPhone]
      );

      const user = userRes.rows[0] ? rowToUser(userRes.rows[0]) : null;
      const passwordOk = user
        ? verifyPassword(password, user.passwordHash)
        : (crypto.scryptSync(password, '00000000000000000000000000000000', 64), false);

      if (!user || !passwordOk) {
        loginRateLimiter.recordFailure(identifier, clientIp);
        res.status(401).json({ error: 'Número/e-mail ou senha incorretos.' });
        return;
      }

      if (user.isSuspended) {
        res.status(403).json({
          error:
            'A sua conta foi temporariamente suspensa pela administração do FinTrack. Contacte o suporte.',
        });
        return;
      }

      loginRateLimiter.reset(identifier, clientIp);

      const workspace = await ensureWorkspace(user.id);
      const subscription = user.isAdmin ? null : await ensureSubscription(user.id);
      const token = await createSessionToken(user.id);

      res.json({
        token,
        user: await sanitizeUser(user),
        workspace,
        subscription,
      });
    })
  );

  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.authTokenId) {
        await getPool().query('DELETE FROM sessions WHERE token_id = $1', [req.authTokenId]);
      }
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const workspace = await ensureWorkspace(user.id);
      const subscription = user.isAdmin ? null : await ensureSubscription(user.id);
      res.json({
        user: await sanitizeUser(user),
        workspace,
        subscription,
      });
    })
  );

  // Update profile data & avatar upload (uses Neon Object Storage S3 when configured)
  app.patch(
    '/api/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const user = req.authUser!;
      const body = req.body as Record<string, unknown>;

      const targetRes = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [user.id]);
      if (!targetRes.rows[0]) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      const target = rowToUser(targetRes.rows[0]);

      if (typeof body.name === 'string') {
        const trimmed = body.name.trim();
        if (trimmed.length < 2 || trimmed.length > 100) {
          res.status(400).json({ error: 'O nome deve ter entre 2 e 100 caracteres.' });
          return;
        }
        target.name = trimmed;
      }

      if (typeof body.phone === 'string') {
        const trimmedPhone = body.phone.trim();
        const norm = normalizePhone(trimmedPhone);
        if (norm.length < 9 || norm.length > 15) {
          res.status(400).json({ error: 'Informe um número de telemóvel válido.' });
          return;
        }
        const dupPhone = await pool.query(
          'SELECT id FROM users WHERE id <> $1 AND phone_normalized = $2 LIMIT 1',
          [target.id, norm]
        );
        if (dupPhone.rows.length > 0) {
          res.status(409).json({ error: 'Este número já está associado a outra conta.' });
          return;
        }
        target.phone = trimmedPhone;
        target.phoneNormalized = norm;
      }

      if (typeof body.email === 'string') {
        const trimmedEmail = body.email.trim();
        if (trimmedEmail && (!isValidEmailFormat(trimmedEmail) || trimmedEmail.length > 120)) {
          res.status(400).json({ error: 'Formato de e-mail inválido.' });
          return;
        }
        const normEmail = trimmedEmail.toLowerCase();
        if (normEmail) {
          const dupEmail = await pool.query(
            'SELECT id FROM users WHERE id <> $1 AND email_normalized = $2 LIMIT 1',
            [target.id, normEmail]
          );
          if (dupEmail.rows.length > 0) {
            res.status(409).json({ error: 'Este e-mail já está em uso por outra conta.' });
            return;
          }
        }
        target.email = trimmedEmail;
        target.emailNormalized = normEmail;
      }

      if (typeof body.address === 'string') {
        const trimmedAddress = body.address.trim();
        if (!isValidAddressText(trimmedAddress)) {
          res.status(400).json({
            error:
              'Informe um endereço válido (ex: Bairro Polana, Maputo Cidade), com pelo menos 5 caracteres e letras reais.',
          });
          return;
        }
        target.address = trimmedAddress;
      }

      if (typeof body.avatarDataUrl === 'string') {
        const parsed = parseAvatarDataUrl(body.avatarDataUrl);
        if (!parsed.valid) {
          res.status(400).json({
            error: 'Foto inválida. Use uma imagem PNG, JPG ou WebP com tamanho reduzido.',
          });
          return;
        }

        const previousS3Key = target.avatarS3Key;

        if (body.avatarDataUrl === '') {
          target.avatarDataUrl = '';
          target.avatarS3Key = '';
          if (previousS3Key && isStorageConfigured()) {
            await deleteObject(previousS3Key).catch(() => {});
          }
        } else if (parsed.buffer && parsed.ext && isStorageConfigured()) {
          const newKey = `avatars/${target.id}/${crypto.randomUUID()}.${parsed.ext}`;
          await uploadObject(newKey, parsed.buffer, parsed.mime);
          target.avatarS3Key = newKey;
          target.avatarDataUrl = '';
          if (previousS3Key) {
            await deleteObject(previousS3Key).catch(() => {});
          }
        } else {
          target.avatarDataUrl = body.avatarDataUrl;
          target.avatarS3Key = '';
        }
      }

      const nowIso = new Date().toISOString();
      await pool.query(
        `UPDATE users
         SET name = $1,
             phone = $2,
             phone_normalized = $3,
             email = $4,
             email_normalized = $5,
             address = $6,
             avatar_data_url = $7,
             avatar_s3_key = $8,
             updated_at = $9
         WHERE id = $10`,
        [
          target.name,
          target.phone,
          target.phoneNormalized,
          target.email,
          target.emailNormalized,
          target.address,
          target.avatarDataUrl,
          target.avatarS3Key,
          nowIso,
          target.id,
        ]
      );

      let workspace = await ensureWorkspace(target.id);
      if (body.currency === 'MZN' || body.currency === 'USD') {
        const wsRes = await pool.query(
          `UPDATE workspaces
           SET currency = $1, updated_at = $2
           WHERE user_id = $3
           RETURNING *`,
          [body.currency, nowIso, target.id]
        );
        if (wsRes.rows[0]) {
          workspace = rowToWorkspace(wsRes.rows[0]);
        }
      }

      res.json({
        user: await sanitizeUser(target),
        workspace,
      });
    })
  );

  // Change password (verifies current password and revokes other sessions)
  app.post(
    '/api/profile/password',
    requireAuth,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const user = req.authUser!;
      const body = req.body as Record<string, unknown>;
      const currentPassword =
        typeof body?.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
      const confirmPassword =
        typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        res.status(400).json({ error: 'A nova senha e a confirmação não coincidem.' });
        return;
      }

      const targetRes = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [user.id]);
      if (!targetRes.rows[0]) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      const target = rowToUser(targetRes.rows[0]);

      if (target.passwordHash) {
        if (!currentPassword || !verifyPassword(currentPassword, target.passwordHash)) {
          res.status(401).json({ error: 'A senha atual está incorreta.' });
          return;
        }
      }

      target.passwordHash = hashPassword(newPassword);
      const nowIso = new Date().toISOString();
      await pool.query('UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3', [
        target.passwordHash,
        nowIso,
        target.id,
      ]);

      if (req.authTokenId) {
        await pool.query('DELETE FROM sessions WHERE user_id = $1 AND token_id <> $2', [
          target.id,
          req.authTokenId,
        ]);
      }

      res.json({ ok: true, user: await sanitizeUser(target) });
    })
  );

  // Save authenticated user's financial workspace
  app.put(
    '/api/workspace',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const existing = await ensureWorkspace(user.id);
      const body = req.body as Record<string, unknown>;

      const nextWorkspace: StoredWorkspace = {
        transactions: Array.isArray(body.transactions) ? body.transactions : existing.transactions,
        budgets: Array.isArray(body.budgets) ? body.budgets : existing.budgets,
        goals: Array.isArray(body.goals) ? body.goals : existing.goals,
        wallets: Array.isArray(body.wallets) ? body.wallets : existing.wallets,
        debts: Array.isArray(body.debts) ? body.debts : existing.debts,
        notes: Array.isArray(body.notes) ? body.notes : existing.notes,
        customCategories: body.customCategories
          ? sanitizeCustomCategories(body.customCategories)
          : existing.customCategories,
        currency:
          body.currency === 'MZN' || body.currency === 'USD' ? body.currency : existing.currency,
        isBalanceHidden:
          typeof body.isBalanceHidden === 'boolean'
            ? body.isBalanceHidden
            : existing.isBalanceHidden,
        alertSettings:
          body.alertSettings && typeof body.alertSettings === 'object'
            ? {
                ...existing.alertSettings,
                ...(body.alertSettings as Partial<AlertSettingsShape>),
              }
            : existing.alertSettings,
        readAlertSignatures: Array.isArray(body.readAlertSignatures)
          ? body.readAlertSignatures.filter((x): x is string => typeof x === 'string')
          : existing.readAlertSignatures,
        updatedAt: new Date().toISOString(),
      };

      if (!user.isAdmin) {
        const sub = await ensureSubscription(user.id);
        if (sub.isTrialExpired || sub.status === 'past_due' || sub.status === 'canceled') {
          res.status(403).json({
            error: 'O seu período de teste de 7 dias expirou. Ative um plano pago para continuar.',
          });
          return;
        }
        const effectivePlan = getEffectiveSubscriptionPlan(sub);
        const limits = PLAN_LIMITS[effectivePlan] ?? PLAN_LIMITS.free;
        if (!limits.multiCurrency && body.currency === 'USD' && existing.currency !== 'USD') {
          res.status(403).json({
            error: 'A função Multimoeda (USD) está disponível apenas no plano FinPro Pessoal.',
          });
          return;
        }
        if (effectivePlan === 'free') {
          if (
            nextWorkspace.transactions.length > limits.maxTransactionsPerMonth &&
            nextWorkspace.transactions.length > existing.transactions.length
          ) {
            res.status(403).json({
              error: `Limite de ${limits.maxTransactionsPerMonth} lançamentos do período de teste atingido. Ative um plano pago para continuar.`,
            });
            return;
          }
          if (
            nextWorkspace.budgets.length > limits.maxBudgets &&
            nextWorkspace.budgets.length > existing.budgets.length
          ) {
            res.status(403).json({
              error: `Limite de ${limits.maxBudgets} categorias de orçamento do período de teste atingido.`,
            });
            return;
          }
          if (
            nextWorkspace.goals.length > limits.maxGoals &&
            nextWorkspace.goals.length > existing.goals.length
          ) {
            res.status(403).json({
              error: `Limite de ${limits.maxGoals} metas financeiras do período de teste atingido.`,
            });
            return;
          }
        }
      }

      await getPool().query(
        `INSERT INTO workspaces (
          user_id, transactions, budgets, goals, wallets, debts, notes, custom_categories, currency, is_balance_hidden, alert_settings, read_alert_signatures, updated_at
        ) VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10, $11::jsonb, $12::jsonb, $13)
        ON CONFLICT (user_id) DO UPDATE SET
          transactions = EXCLUDED.transactions,
          budgets = EXCLUDED.budgets,
          goals = EXCLUDED.goals,
          wallets = EXCLUDED.wallets,
          debts = EXCLUDED.debts,
          notes = EXCLUDED.notes,
          custom_categories = EXCLUDED.custom_categories,
          currency = EXCLUDED.currency,
          is_balance_hidden = EXCLUDED.is_balance_hidden,
          alert_settings = EXCLUDED.alert_settings,
          read_alert_signatures = EXCLUDED.read_alert_signatures,
          updated_at = EXCLUDED.updated_at`,
        [
          user.id,
          JSON.stringify(nextWorkspace.transactions),
          JSON.stringify(nextWorkspace.budgets),
          JSON.stringify(nextWorkspace.goals),
          JSON.stringify(nextWorkspace.wallets),
          JSON.stringify(nextWorkspace.debts),
          JSON.stringify(nextWorkspace.notes),
          JSON.stringify(nextWorkspace.customCategories),
          nextWorkspace.currency,
          nextWorkspace.isBalanceHidden,
          JSON.stringify(nextWorkspace.alertSettings),
          JSON.stringify(nextWorkspace.readAlertSignatures),
          nextWorkspace.updatedAt,
        ]
      );

      res.json({ workspace: nextWorkspace });
    })
  );

  // Reset all financial workspace data (available on Free and Pro, requires password)
  app.post(
    '/api/workspace/reset',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const password = String(req.body?.password ?? '');
      if (!password || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({
          error: 'Senha incorreta. Informe a sua senha atual para confirmar.',
        });
        return;
      }

      const empty = createEmptyWorkspace();
      await getPool().query(
        `UPDATE workspaces
         SET transactions = $1::jsonb,
             budgets = $2::jsonb,
             goals = $3::jsonb,
             wallets = $4::jsonb,
             debts = $5::jsonb,
             notes = $6::jsonb,
             custom_categories = $7::jsonb,
             currency = $8,
             is_balance_hidden = $9,
             alert_settings = $10::jsonb,
             read_alert_signatures = $11::jsonb,
             updated_at = $12
         WHERE user_id = $13`,
        [
          JSON.stringify(empty.transactions),
          JSON.stringify(empty.budgets),
          JSON.stringify(empty.goals),
          JSON.stringify(empty.wallets),
          JSON.stringify(empty.debts),
          JSON.stringify(empty.notes),
          JSON.stringify(empty.customCategories),
          empty.currency,
          empty.isBalanceHidden,
          JSON.stringify(empty.alertSettings),
          JSON.stringify(empty.readAlertSignatures),
          empty.updatedAt,
          user.id,
        ]
      );

      res.json({
        ok: true,
        workspace: empty,
        message: 'Todos os seus dados financeiros foram zerados com sucesso.',
      });
    })
  );

  // Submit a real support ticket
  app.post(
    '/api/support',
    requireAuth,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const user = req.authUser!;
      const body = req.body as Record<string, unknown>;
      const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
      const category = typeof body?.category === 'string' ? body.category.trim() : 'Geral';
      const contactChannel =
        typeof body?.contactChannel === 'string' ? body.contactChannel.trim() : 'WhatsApp';
      const message = typeof body?.message === 'string' ? body.message.trim() : '';

      if (subject.length < 3 || subject.length > 120) {
        res.status(400).json({ error: 'Informe um assunto com pelo menos 3 caracteres.' });
        return;
      }
      if (message.length < 8 || message.length > 1500) {
        res.status(400).json({ error: 'Descreva a sua solicitação com pelo menos 8 caracteres.' });
        return;
      }

      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const code = `FT-${new Date().getFullYear()}-${suffix}`;
      const id = `sup_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();

      const ticketRes = await pool.query(
        `INSERT INTO support_tickets (
          id, code, user_id, user_name, user_phone, user_email, subject, category, contact_channel, message, status, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'aberto', $11)
        RETURNING *`,
        [
          id,
          code,
          user.id,
          user.name,
          user.phone,
          user.email,
          subject,
          category.slice(0, 60),
          contactChannel.slice(0, 40),
          message,
          nowIso,
        ]
      );

      res.status(201).json({ ticket: rowToSupportTicket(ticketRes.rows[0]) });
    })
  );

  // List support tickets for the authenticated user
  app.get(
    '/api/support',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const ticketsRes = await getPool().query(
        'SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC',
        [user.id]
      );
      res.json({ tickets: ticketsRes.rows.map(rowToSupportTicket) });
    })
  );

  // Helper: enforce FinPro Pessoal (or Admin) for cloud backups & JSON restore
  async function assertBackupPermission(user: StoredUser): Promise<void> {
    if (user.isAdmin) return;
    const sub = await ensureSubscription(user.id);
    const effective = getEffectiveSubscriptionPlan(sub);
    if (!PLAN_LIMITS[effective]?.canUseBackups) {
      const err = new Error(
        'Os Backups na Nuvem e Restauro estão disponíveis apenas no plano FinPro Pessoal.'
      ) as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }
  }

  function mapBackupRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      label: String(row.label ?? 'Backup Manual'),
      transactionsCount: Number(row.transactions_count ?? 0),
      budgetsCount: Number(row.budgets_count ?? 0),
      goalsCount: Number(row.goals_count ?? 0),
      walletsCount: Number(row.wallets_count ?? 0),
      createdAt: new Date(String(row.created_at)).toISOString(),
    };
  }

  // List user's cloud backups (Pro only)
  app.get(
    '/api/backups',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const result = await getPool().query(
        `SELECT id, label, transactions_count, budgets_count, goals_count, wallets_count, created_at
         FROM workspace_backups
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 15`,
        [user.id]
      );

      res.json({ ok: true, backups: result.rows.map(mapBackupRow) });
    })
  );

  // Create a new cloud backup snapshot (Pro only)
  app.post(
    '/api/backups',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const ws = await ensureWorkspace(user.id);
      const rawLabel = String(req.body?.label ?? '').trim();
      const label = rawLabel ? rawLabel.slice(0, 80) : 'Backup Manual';
      const id = `bkp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const pool = getPool();

      const insertRes = await pool.query(
        `INSERT INTO workspace_backups (
          id, user_id, label, transactions_count, budgets_count, goals_count, wallets_count, snapshot, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
        RETURNING id, label, transactions_count, budgets_count, goals_count, wallets_count, created_at`,
        [
          id,
          user.id,
          label,
          ws.transactions.length,
          ws.budgets.length,
          ws.goals.length,
          ws.wallets.length,
          JSON.stringify(ws),
        ]
      );

      // Keep only the 15 most recent backups per user
      await pool.query(
        `DELETE FROM workspace_backups
         WHERE user_id = $1
           AND id NOT IN (
             SELECT id FROM workspace_backups WHERE user_id = $1 ORDER BY created_at DESC LIMIT 15
           )`,
        [user.id]
      );

      res.status(201).json({ ok: true, backup: mapBackupRow(insertRes.rows[0]) });
    })
  );

  // Download a cloud backup snapshot as JSON (Pro only)
  app.get(
    '/api/backups/:id/download',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const backupId = String(req.params.id ?? '').trim();
      const result = await getPool().query(
        `SELECT id, label, transactions_count, budgets_count, goals_count, wallets_count, snapshot, created_at
         FROM workspace_backups
         WHERE id = $1 AND user_id = $2
         LIMIT 1`,
        [backupId, user.id]
      );
      if (!result.rows[0]) {
        res.status(404).json({ error: 'Backup não encontrado.' });
        return;
      }

      const row = result.rows[0];
      const backupMeta = mapBackupRow(row);
      res.json({
        ok: true,
        backup: backupMeta,
        snapshot: row.snapshot,
        export: {
          version: 1,
          app: 'FinTrack',
          exportedAt: new Date().toISOString(),
          label: backupMeta.label,
          workspace: row.snapshot,
        },
      });
    })
  );

  // Restore workspace from a cloud backup snapshot (Pro only)
  app.post(
    '/api/backups/:id/restore',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const backupId = String(req.params.id ?? '').trim();
      const pool = getPool();
      const result = await pool.query(
        `SELECT snapshot FROM workspace_backups WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [backupId, user.id]
      );
      if (!result.rows[0]) {
        res.status(404).json({ error: 'Backup não encontrado.' });
        return;
      }

      const snap = (result.rows[0].snapshot ?? {}) as Partial<StoredWorkspace>;
      const restored: StoredWorkspace = {
        transactions: Array.isArray(snap.transactions) ? snap.transactions : [],
        budgets: Array.isArray(snap.budgets) ? snap.budgets : [],
        goals: Array.isArray(snap.goals) ? snap.goals : [],
        wallets: Array.isArray(snap.wallets) ? snap.wallets : [],
        debts: Array.isArray(snap.debts) ? snap.debts : [],
        notes: Array.isArray(snap.notes) ? snap.notes : [],
        customCategories: sanitizeCustomCategories(snap.customCategories),
        currency: snap.currency === 'USD' ? 'USD' : 'MZN',
        isBalanceHidden: Boolean(snap.isBalanceHidden),
        alertSettings: {
          ...DEFAULT_ALERT_SETTINGS,
          ...(snap.alertSettings && typeof snap.alertSettings === 'object' ? snap.alertSettings : {}),
        },
        readAlertSignatures: Array.isArray(snap.readAlertSignatures)
          ? snap.readAlertSignatures.filter((x): x is string => typeof x === 'string')
          : [],
        updatedAt: new Date().toISOString(),
      };

      await pool.query(
        `UPDATE workspaces
         SET transactions = $2::jsonb,
             budgets = $3::jsonb,
             goals = $4::jsonb,
             wallets = $5::jsonb,
             debts = $6::jsonb,
             notes = $7::jsonb,
             custom_categories = $8::jsonb,
             currency = $9,
             is_balance_hidden = $10,
             alert_settings = $11::jsonb,
             read_alert_signatures = $12::jsonb,
             updated_at = $13
         WHERE user_id = $1`,
        [
          user.id,
          JSON.stringify(restored.transactions),
          JSON.stringify(restored.budgets),
          JSON.stringify(restored.goals),
          JSON.stringify(restored.wallets),
          JSON.stringify(restored.debts),
          JSON.stringify(restored.notes),
          JSON.stringify(restored.customCategories),
          restored.currency,
          restored.isBalanceHidden,
          JSON.stringify(restored.alertSettings),
          JSON.stringify(restored.readAlertSignatures),
          restored.updatedAt,
        ]
      );

      res.json({ ok: true, workspace: restored, message: 'Backup restaurado com sucesso!' });
    })
  );

  // Restore workspace from an uploaded JSON backup file (Pro only)
  app.post(
    ['/api/backups/restore-file', '/api/backups/import'],
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const raw = (req.body?.workspace ?? req.body?.snapshot ?? req.body ?? {}) as Record<string, unknown>;
      if (!Array.isArray(raw.transactions) || !Array.isArray(raw.budgets) || !Array.isArray(raw.goals)) {
        res.status(400).json({ error: 'Ficheiro de backup inválido ou corrompido.' });
        return;
      }

      const restored: StoredWorkspace = {
        transactions: raw.transactions,
        budgets: raw.budgets,
        goals: raw.goals,
        wallets: Array.isArray(raw.wallets) ? raw.wallets : [],
        debts: Array.isArray(raw.debts) ? raw.debts : [],
        notes: Array.isArray(raw.notes) ? raw.notes : [],
        customCategories: sanitizeCustomCategories(raw.customCategories),
        currency: raw.currency === 'USD' ? 'USD' : 'MZN',
        isBalanceHidden: Boolean(raw.isBalanceHidden),
        alertSettings: {
          ...DEFAULT_ALERT_SETTINGS,
          ...(raw.alertSettings && typeof raw.alertSettings === 'object'
            ? (raw.alertSettings as Partial<AlertSettingsShape>)
            : {}),
        },
        readAlertSignatures: Array.isArray(raw.readAlertSignatures)
          ? raw.readAlertSignatures.filter((x): x is string => typeof x === 'string')
          : [],
        updatedAt: new Date().toISOString(),
      };

      await getPool().query(
        `UPDATE workspaces
         SET transactions = $2::jsonb,
             budgets = $3::jsonb,
             goals = $4::jsonb,
             wallets = $5::jsonb,
             debts = $6::jsonb,
             notes = $7::jsonb,
             custom_categories = $8::jsonb,
             currency = $9,
             is_balance_hidden = $10,
             alert_settings = $11::jsonb,
             read_alert_signatures = $12::jsonb,
             updated_at = $13
         WHERE user_id = $1`,
        [
          user.id,
          JSON.stringify(restored.transactions),
          JSON.stringify(restored.budgets),
          JSON.stringify(restored.goals),
          JSON.stringify(restored.wallets),
          JSON.stringify(restored.debts),
          JSON.stringify(restored.notes),
          JSON.stringify(restored.customCategories),
          restored.currency,
          restored.isBalanceHidden,
          JSON.stringify(restored.alertSettings),
          JSON.stringify(restored.readAlertSignatures),
          restored.updatedAt,
        ]
      );

      res.json({ ok: true, workspace: restored, message: 'Backup importado e restaurado com sucesso!' });
    })
  );

  // Delete a cloud backup (Pro only)
  app.delete(
    '/api/backups/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      try {
        await assertBackupPermission(user);
      } catch (err) {
        res.status(403).json({ error: (err as Error).message });
        return;
      }

      const backupId = String(req.params.id ?? '').trim();
      await getPool().query(`DELETE FROM workspace_backups WHERE id = $1 AND user_id = $2`, [
        backupId,
        user.id,
      ]);

      res.json({ ok: true });
    })
  );

  // Get current user's subscription and SaaS limits
  app.get(
    '/api/subscription',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      if (user.isAdmin) {
        res.json({
          ok: true,
          subscription: null,
          isAdmin: true,
          limits: PLAN_LIMITS.business,
          usage: {
            transactionsThisMonth: 0,
            budgetsCount: 0,
            goalsCount: 0,
          },
        });
        return;
      }

      const subscription = await ensureSubscription(user.id);
      const ws = await ensureWorkspace(user.id);

      const now = new Date();
      const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const transactions = Array.isArray(ws.transactions)
        ? (ws.transactions as Array<{ date?: string }>)
        : [];
      const transactionsThisMonth = transactions.filter(
        (t) => typeof t.date === 'string' && t.date.startsWith(currentYearMonth)
      ).length;

      const effectivePlan = getEffectiveSubscriptionPlan(subscription);
      const limits = PLAN_LIMITS[effectivePlan] ?? PLAN_LIMITS.free;

      res.json({
        ok: true,
        subscription,
        limits,
        usage: {
          transactionsThisMonth,
          budgetsCount: Array.isArray(ws.budgets) ? ws.budgets.length : 0,
          goalsCount: Array.isArray(ws.goals) ? ws.goals.length : 0,
        },
      });
    })
  );

  // Upgrade or change subscription plan (SaaS Checkout)
  app.post(
    '/api/subscription/upgrade',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const rawPlan = req.body?.plan;
      const paymentMethod = String(req.body?.paymentMethod ?? 'mpesa').toLowerCase();
      const rawPhone = String(req.body?.phone ?? user.phone ?? '').trim();
      const billingCycle = req.body?.billingCycle === 'yearly' ? 'yearly' : 'monthly';

      if (rawPlan === 'business') {
        res.status(400).json({
          error:
            'O Plano Business estará disponível em breve (após atingirmos 100 utilizadores ativos recorrentes). Escolha o FinPro Pessoal para acesso total ilimitado.',
        });
        return;
      }

      if (rawPlan !== 'pro' && rawPlan !== 'free') {
        res.status(400).json({
          error: 'Plano inválido selecionado. Opções válidas: free, pro.',
        });
        return;
      }

      const plan: SubscriptionPlan = rawPlan;
      const pool = getPool();
      const currentSub = await ensureSubscription(user.id);

      if (plan === 'free') {
        // Anti-abuse check for free trial: only 1 time ever per user and phone!
        const phoneNormalized = user.phoneNormalized;
        let alreadyUsed = Boolean(user.trialUsed);
        if (!alreadyUsed && phoneNormalized) {
          const audit = await pool.query(
            `SELECT 1 FROM trial_audit_log WHERE phone_normalized = $1 LIMIT 1`,
            [phoneNormalized]
          );
          if (audit.rows.length > 0) alreadyUsed = true;
        }

        if (alreadyUsed || currentSub.status === 'past_due' || currentSub.plan === 'free') {
          res.status(400).json({
            error:
              'O período de teste gratuito de 7 dias já foi utilizado para este número. Escolha o FinPro Pessoal ou Negócios para continuar.',
          });
          return;
        }

        // Automatic 7-day trial activation
        const now = new Date();
        const nowIso = now.toISOString();
        const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

        const updateRes = await pool.query(
          `UPDATE subscriptions
           SET plan = 'free',
               status = 'trialing',
               billing_cycle = 'monthly',
               price_paid = 0,
               payment_method = 'free',
               started_at = $1,
               expires_at = $2,
               updated_at = $1
           WHERE user_id = $3
           RETURNING *`,
          [nowIso, expiresAt, user.id]
        );

        const auditId = `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await pool.query(
          `INSERT INTO trial_audit_log (id, user_id, phone_normalized, started_at, expires_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $4)
           ON CONFLICT DO NOTHING`,
          [auditId, user.id, phoneNormalized, nowIso, expiresAt]
        );
        await pool.query(
          `UPDATE users SET trial_used = TRUE, trial_started_at = $1, trial_ended_at = $2 WHERE id = $3`,
          [nowIso, expiresAt, user.id]
        );

        const updated = updateRes.rows[0] ? rowToSubscription(updateRes.rows[0]) : currentSub;
        res.json({
          ok: true,
          subscription: updated,
          message: 'Período de teste gratuito de 7 dias ativado com sucesso!',
        });
        return;
      }

      // Paid plans: Pro (199 MT / 2.149 MT) or Business (799 MT / 7.670 MT)
      let price = 0;
      if (plan === 'pro') {
        price = billingCycle === 'yearly' ? 2149 : 199;
      } else if (plan === 'business') {
        price = billingCycle === 'yearly' ? 7670 : 799;
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const prefix =
        paymentMethod === 'escalepay'
          ? 'EP'
          : paymentMethod === 'emola'
            ? 'EM'
            : paymentMethod === 'card'
              ? 'CARD'
              : 'MP';
      const reference = `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;

      // Paid subscriptions require Admin approval or EscalePay webhook confirmation!
      // Keep current `plan` and `expires_at` untouched until confirmed.
      // If renewing an already-active plan, keep status = 'active' so access is not interrupted.
      const isRenewal = currentSub.plan === plan && currentSub.status === 'active';
      const nextStatus = isRenewal ? 'active' : 'pending_approval';
      const updateRes = await pool.query(
        `UPDATE subscriptions
         SET pending_plan = $1,
             status = $9,
             billing_cycle = $2,
             price_paid = $3,
             payment_method = $4,
             payment_phone = $5,
             payment_reference = $6,
             updated_at = $7
         WHERE user_id = $8
         RETURNING *`,
        [
          plan,
          billingCycle,
          price,
          paymentMethod,
          rawPhone,
          reference,
          nowIso,
          user.id,
          nextStatus,
        ]
      );

      const updated = updateRes.rows[0]
        ? rowToSubscription(updateRes.rows[0])
        : await ensureSubscription(user.id);

      res.json({
        ok: true,
        subscription: updated,
        message:
          paymentMethod === 'escalepay'
            ? `Checkout EscalePay iniciado (Ref: ${reference}). Assim que concluir o pagamento, o seu plano será ${isRenewal ? 'renovado' : 'ativado'} automaticamente.`
            : `Pedido de subscrição ${plan === 'pro' ? 'FinPro Pessoal' : 'FinPro Negócios'} enviado! Referência: ${reference}. A conta será ativada após conferência do pagamento pelo administrador.`,
      });
    })
  );

  // Cancel current paid subscription
  app.post(
    '/api/subscription/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const pool = getPool();
      const currentSub = await ensureSubscription(user.id);

      if (currentSub.plan === 'free' && currentSub.status === 'canceled') {
        res.json({
          ok: true,
          subscription: currentSub,
          message: 'O plano já se encontra cancelado.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const updateRes = await pool.query(
        `UPDATE subscriptions
         SET plan = 'free',
             pending_plan = NULL,
             status = 'canceled',
             updated_at = $1
         WHERE user_id = $2
         RETURNING *`,
        [nowIso, user.id]
      );

      const updated = updateRes.rows[0] ? rowToSubscription(updateRes.rows[0]) : currentSub;
      res.json({
        ok: true,
        subscription: updated,
        message: 'Plano cancelado com sucesso. A sua conta voltou ao modo gratuito.',
      });
    })
  );

  // EscalePay Webhook: automatic plan activation & lifecycle sync
  app.post(
    '/api/webhooks/escalepay',
    asyncHandler(async (req, res) => {
      const expectedSecret = (process.env.ESCALEPAY_WEBHOOK_SECRET ?? '').trim();
      if (expectedSecret) {
        const receivedSecret = String(req.header('x-webhook-secret') ?? '').trim();
        const a = Buffer.from(receivedSecret, 'utf8');
        const b = Buffer.from(expectedSecret, 'utf8');
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          res.status(401).json({ error: 'Invalid webhook secret.' });
          return;
        }
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const data = (
        body.data && typeof body.data === 'object' ? body.data : body
      ) as Record<string, unknown>;
      const customer = (
        data.customer && typeof data.customer === 'object'
          ? data.customer
          : data.buyer && typeof data.buyer === 'object'
            ? data.buyer
            : body.customer && typeof body.customer === 'object'
              ? body.customer
              : {}
      ) as Record<string, unknown>;
      const product = (
        data.product && typeof data.product === 'object'
          ? data.product
          : body.product && typeof body.product === 'object'
            ? body.product
            : {}
      ) as Record<string, unknown>;

      const eventType = String(
        body.event ?? body.event_type ?? body.type ?? data.event ?? data.status ?? 'unknown'
      ).trim();
      const externalId = String(
        data.transaction_id ?? data.payment_id ?? data.subscription_id ?? data.id ?? body.id ?? ''
      ).trim();
      const customerEmail = String(
        customer.email ?? data.customer_email ?? data.email ?? body.email ?? ''
      )
        .trim()
        .toLowerCase();
      const customerPhone = String(
        customer.phone ?? customer.telefone ?? data.customer_phone ?? data.phone ?? body.phone ?? ''
      ).trim();
      const productId = String(
        product.id ?? data.product_id ?? body.product_id ?? ''
      ).trim();
      const amount = Number(data.amount ?? data.price ?? data.total ?? body.amount ?? 0) || 0;

      const pool = getPool();

      // Match FinTrack user by normalized email or normalized phone
      let matchedUserId: string | null = null;
      if (customerEmail) {
        const byEmail = await pool.query(
          `SELECT id FROM users WHERE email_normalized = $1 LIMIT 1`,
          [customerEmail]
        );
        if (byEmail.rows[0]) matchedUserId = String(byEmail.rows[0].id);
      }
      if (!matchedUserId && customerPhone) {
        const phoneNorm = normalizePhone(customerPhone);
        if (phoneNorm) {
          const byPhone = await pool.query(
            `SELECT id FROM users WHERE phone_normalized = $1 LIMIT 1`,
            [phoneNorm]
          );
          if (byPhone.rows[0]) matchedUserId = String(byPhone.rows[0].id);
        }
      }

      const evtId = `ep_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const insertEvt = await pool.query(
        `INSERT INTO payment_webhook_events (
          id, provider, event_type, external_id, user_id, customer_email, customer_phone, product_id, amount, status, payload
        ) VALUES ($1, 'escalepay', $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
        ON CONFLICT (provider, external_id, event_type) WHERE external_id <> '' DO NOTHING
        RETURNING id`,
        [
          evtId,
          eventType,
          externalId,
          matchedUserId,
          customerEmail,
          customerPhone,
          productId,
          amount,
          matchedUserId ? 'processed' : 'user_not_found',
          JSON.stringify(body),
        ]
      );

      // Idempotent duplicate check
      if (externalId && insertEvt.rows.length === 0) {
        res.json({ ok: true, duplicate: true });
        return;
      }

      if (!matchedUserId) {
        res.status(202).json({
          ok: true,
          processed: false,
          reason: 'No FinTrack user matched customer email or phone.',
        });
        return;
      }

      const normEvent = eventType
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      const isActivation =
        normEvent.includes('confirmado') ||
        normEvent.includes('confirmed') ||
        normEvent.includes('paid') ||
        normEvent.includes('approved') ||
        normEvent.includes('reativada') ||
        normEvent.includes('reactivated');

      const isRevocation =
        normEvent.includes('cancelada') ||
        normEvent.includes('canceled') ||
        normEvent.includes('cancelled') ||
        normEvent.includes('reembolso') ||
        normEvent.includes('refund') ||
        normEvent.includes('chargeback');

      if (isActivation) {
        const existingSub = await ensureSubscription(matchedUserId);
        const settingsRes = await pool.query(
          `SELECT promo_yearly_product_id, promo_monthly_price, promo_yearly_price
           FROM platform_settings WHERE id = 'default' LIMIT 1`
        );
        const settingsRow = settingsRes.rows[0];
        const yearlyProductId = (process.env.ESCALEPAY_YEARLY_PRODUCT_ID ?? '2239201').trim();
        const promoYearlyProductId = String(settingsRow?.promo_yearly_product_id ?? '').trim();
        const intervalHint = String(
          data.billing_cycle ?? data.interval ?? product.interval ?? ''
        ).toLowerCase();
        const billingCycle: 'monthly' | 'yearly' =
          (yearlyProductId && productId === yearlyProductId) ||
          (promoYearlyProductId && productId === promoYearlyProductId) ||
          amount >= 1500 ||
          intervalHint.includes('year') ||
          intervalHint.includes('anual')
            ? 'yearly'
            : 'monthly';

        const days = billingCycle === 'yearly' ? 365 : 30;
        const nowMs = Date.now();
        const currentExpiryMs = existingSub.expiresAt ? new Date(existingSub.expiresAt).getTime() : 0;
        const baseMs =
          existingSub.plan === 'pro' && existingSub.status === 'active' && currentExpiryMs > nowMs
            ? currentExpiryMs
            : nowMs;
        const expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
        const officialPrice = amount > 0 ? amount : billingCycle === 'yearly' ? 2149 : 199;

        await pool.query(
          `UPDATE subscriptions
           SET plan = 'pro',
               pending_plan = NULL,
               status = 'active',
               billing_cycle = $1,
               payment_method = 'escalepay',
               payment_phone = CASE WHEN $2 <> '' THEN $2 ELSE payment_phone END,
               payment_reference = CASE WHEN $3 <> '' THEN $3 ELSE payment_reference END,
               price_paid = $4,
               started_at = NOW(),
               expires_at = $5,
               updated_at = NOW()
           WHERE user_id = $6`,
          [
            billingCycle,
            customerPhone,
            externalId || `EP-${Date.now()}`,
            officialPrice,
            expiresAt,
            matchedUserId,
          ]
        );
      } else if (isRevocation) {
        await pool.query(
          `UPDATE subscriptions
           SET plan = 'free',
               status = 'canceled',
               pending_plan = NULL,
               updated_at = NOW()
           WHERE user_id = $1`,
          [matchedUserId]
        );
      }

      res.json({ ok: true, processed: true, userId: matchedUserId, eventType });
    })
  );

  // SaaS Admin: Overview Metrics (Valores 100% Reais do Banco de Dados)
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const usersCountRes = await pool.query('SELECT COUNT(*) AS count FROM users WHERE is_admin = FALSE');
      const subsRes = await pool.query(
        `SELECT plan, status, COUNT(*) AS count, COALESCE(SUM(price_paid), 0) AS total_paid
         FROM subscriptions
         GROUP BY plan, status`
      );
      const mrrRes = await pool.query(
        `SELECT COALESCE(SUM(price_paid), 0) AS mrr
         FROM subscriptions
         WHERE status = 'active'`
      );
      const openTicketsRes = await pool.query(
        `SELECT COUNT(*) AS count FROM support_tickets WHERE status = 'aberto'`
      );

      // Faturamento real diário dos últimos 7 dias (sem dados simulados)
      const weeklyRes = await pool.query(
        `SELECT EXTRACT(DOW FROM updated_at) AS dow, COALESCE(SUM(price_paid), 0) AS total
         FROM subscriptions
         WHERE status = 'active' AND updated_at >= NOW() - INTERVAL '7 days'
         GROUP BY EXTRACT(DOW FROM updated_at)`
      );

      const weeklyByDow: Record<number, number> = {};
      for (const row of weeklyRes.rows) {
        weeklyByDow[Number(row.dow)] = Number(row.total ?? 0);
      }

      const days = [
        { label: 'Dom', dow: 0 },
        { label: 'Seg', dow: 1 },
        { label: 'Ter', dow: 2 },
        { label: 'Qua', dow: 3 },
        { label: 'Qui', dow: 4 },
        { label: 'Sex', dow: 5 },
        { label: 'Sáb', dow: 6 },
      ];
      const realWeeklyRevenue = days.map((d) => ({
        label: d.label,
        val: weeklyByDow[d.dow] ?? 0,
      }));

      let proCount = 0;
      let businessCount = 0;
      let freeCount = 0;

      for (const row of subsRes.rows) {
        const count = Number(row.count ?? 0);
        if (row.plan === 'pro') proCount += count;
        else if (row.plan === 'business') businessCount += count;
        else freeCount += count;
      }

      const totalUsers = Number(usersCountRes.rows[0]?.count ?? 0);
      const mrrMzn = Number(mrrRes.rows[0]?.mrr ?? 0);

      res.json({
        ok: true,
        stats: {
          totalUsers,
          totalSubscriptions: proCount + businessCount + freeCount,
          proUsersCount: proCount,
          businessUsersCount: businessCount,
          freeUsersCount: freeCount,
          mrrMzn,
          weeklyRevenue: realWeeklyRevenue,
          openTicketsCount: Number(openTicketsRes.rows[0]?.count ?? 0),
        },
      });
    })
  );

  // SaaS Admin: Users & Subscriptions List (with full registration & safe aggregated usage details)
  app.get(
    '/api/admin/users',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const rowsRes = await pool.query(
        `SELECT u.id, u.name, u.phone, u.phone_normalized, u.email, u.address,
                u.is_admin, COALESCE(u.is_suspended, FALSE) AS is_suspended,
                u.accepted_terms_at, u.created_at, u.updated_at,
                COALESCE(u.trial_used, FALSE) AS trial_used,
                u.trial_started_at, u.trial_ended_at,
                u.avatar_data_url, u.avatar_s3_key,
                (u.avatar_data_url <> '' OR u.avatar_s3_key <> '') AS has_avatar,
                COALESCE(s.plan, 'free') AS plan,
                s.pending_plan,
                COALESCE(s.status, 'active') AS status,
                COALESCE(s.payment_method, 'free') AS payment_method,
                COALESCE(s.payment_phone, '') AS payment_phone,
                COALESCE(s.payment_reference, '') AS payment_reference,
                COALESCE(s.billing_cycle, 'monthly') AS billing_cycle,
                COALESCE(s.price_paid, 0) AS price_paid,
                COALESCE(s.currency, 'MZN') AS sub_currency,
                s.started_at AS sub_started_at,
                s.expires_at AS sub_expires_at,
                COALESCE(w.currency, 'MZN') AS workspace_currency,
                w.updated_at AS workspace_updated_at,
                CASE WHEN jsonb_typeof(w.transactions) = 'array' THEN jsonb_array_length(w.transactions) ELSE 0 END AS transactions_count,
                CASE WHEN jsonb_typeof(w.budgets) = 'array' THEN jsonb_array_length(w.budgets) ELSE 0 END AS budgets_count,
                CASE WHEN jsonb_typeof(w.goals) = 'array' THEN jsonb_array_length(w.goals) ELSE 0 END AS goals_count,
                CASE WHEN jsonb_typeof(w.wallets) = 'array' THEN jsonb_array_length(w.wallets) ELSE 0 END AS wallets_count,
                COALESCE(sess.last_login_ms, 0) AS last_login_ms,
                COALESCE(sess.active_sessions_count, 0) AS active_sessions_count,
                COALESCE(bk.backups_count, 0) AS backups_count
         FROM users u
         LEFT JOIN subscriptions s ON u.id = s.user_id
         LEFT JOIN workspaces w ON u.id = w.user_id
         LEFT JOIN (
           SELECT user_id,
                  MAX(created_at) AS last_login_ms,
                  COUNT(*) FILTER (WHERE expires_at > (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT) AS active_sessions_count
           FROM sessions
           GROUP BY user_id
         ) sess ON u.id = sess.user_id
         LEFT JOIN (
           SELECT user_id, COUNT(*) AS backups_count
           FROM workspace_backups
           GROUP BY user_id
         ) bk ON u.id = bk.user_id
         WHERE COALESCE(u.is_admin, FALSE) = FALSE
         ORDER BY u.created_at DESC
         LIMIT 100`
      );

      const nowMs = Date.now();
      const users = await Promise.all(
        rowsRes.rows.map(async (r) => {
          const lastLoginMs = Number(r.last_login_ms || 0);
          const expiresAtIso = r.sub_expires_at ? new Date(String(r.sub_expires_at)).toISOString() : null;
          let avatarUrl = String(r.avatar_data_url ?? '');
          const avatarS3Key = String(r.avatar_s3_key ?? '');
          if (avatarS3Key && isStorageConfigured()) {
            try {
              avatarUrl = await getPresignedObjectUrl(avatarS3Key, 3600);
            } catch {
              // Keep avatar_data_url fallback if presign fails
            }
          }
          return {
            id: String(r.id),
            name: String(r.name),
            phone: String(r.phone),
            phoneNormalized: String(r.phone_normalized ?? ''),
            email: String(r.email ?? ''),
            address: String(r.address ?? ''),
            isAdmin: Boolean(r.is_admin),
            isSuspended: Boolean(r.is_suspended),
            hasAvatar: Boolean(r.has_avatar),
            avatarUrl,
            acceptedTermsAt: r.accepted_terms_at ? new Date(String(r.accepted_terms_at)).toISOString() : null,
            createdAt: new Date(String(r.created_at)).toISOString(),
            updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : null,
            lastLoginAt: lastLoginMs > 0 ? new Date(lastLoginMs).toISOString() : null,
            activeSessionsCount: Number(r.active_sessions_count || 0),
            trialUsed: Boolean(r.trial_used),
            trialStartedAt: r.trial_started_at ? new Date(String(r.trial_started_at)).toISOString() : null,
            trialEndedAt: r.trial_ended_at ? new Date(String(r.trial_ended_at)).toISOString() : null,
            plan: String(r.plan),
            pendingPlan: r.pending_plan ? String(r.pending_plan) : null,
            status: String(r.status),
            paymentMethod: String(r.payment_method),
            paymentPhone: String(r.payment_phone ?? ''),
            paymentReference: String(r.payment_reference),
            billingCycle: String(r.billing_cycle),
            pricePaid: Number(r.price_paid || 0),
            currency: String(r.sub_currency || 'MZN'),
            startedAt: r.sub_started_at ? new Date(String(r.sub_started_at)).toISOString() : null,
            expiresAt: expiresAtIso,
            daysRemaining: expiresAtIso ? computeTrialDaysRemaining(expiresAtIso, nowMs) : null,
            workspaceCurrency: String(r.workspace_currency || 'MZN'),
            workspaceUpdatedAt: r.workspace_updated_at ? new Date(String(r.workspace_updated_at)).toISOString() : null,
            transactionsCount: Number(r.transactions_count || 0),
            budgetsCount: Number(r.budgets_count || 0),
            goalsCount: Number(r.goals_count || 0),
            walletsCount: Number(r.wallets_count || 0),
            backupsCount: Number(r.backups_count || 0),
          };
        })
      );

      res.json({ ok: true, users });
    })
  );

  // SaaS Admin: Update a User's Plan Manually
  app.post(
    '/api/admin/users/plan',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const targetId = String(req.body?.targetId ?? '').trim();
      const nextPlan = String(req.body?.plan ?? 'free').toLowerCase();

      if (!targetId) {
        res.status(400).json({ error: 'ID de utilizador alvo não informado.' });
        return;
      }
      if (nextPlan !== 'free' && nextPlan !== 'pro' && nextPlan !== 'business') {
        res.status(400).json({ error: 'Plano inválido.' });
        return;
      }

      const existingSub = await ensureSubscription(targetId);
      let updateRes;
      if (nextPlan === 'free') {
        const userRow = await pool.query(`SELECT trial_used FROM users WHERE id = $1`, [targetId]);
        const trialUsed = Boolean(userRow.rows[0]?.trial_used);
        const now = new Date();
        const freeStatus = trialUsed ? 'past_due' : 'trialing';
        const freeExpires = trialUsed
          ? now.toISOString()
          : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
        updateRes = await pool.query(
          `UPDATE subscriptions
           SET plan = 'free', pending_plan = NULL, status = $1, expires_at = $2, updated_at = NOW()
           WHERE user_id = $3
           RETURNING *`,
          [freeStatus, freeExpires, targetId]
        );
      } else {
        const durationDays = existingSub.billingCycle === 'yearly' ? 365 : 30;
        const paidExpires = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
        updateRes = await pool.query(
          `UPDATE subscriptions
           SET plan = $1, pending_plan = NULL, status = 'active', started_at = NOW(), expires_at = $2, updated_at = NOW()
           WHERE user_id = $3
           RETURNING *`,
          [nextPlan, paidExpires, targetId]
        );
      }

      res.json({
        ok: true,
        subscription: updateRes.rows[0] ? rowToSubscription(updateRes.rows[0]) : null,
        message: `Plano do utilizador alterado para ${nextPlan.toUpperCase()}.`,
      });
    })
  );

  // SaaS Admin: List all support tickets
  app.get(
    '/api/admin/tickets',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const resTickets = await pool.query(
        `SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 100`
      );
      res.json({ ok: true, tickets: resTickets.rows.map(rowToSupportTicket) });
    })
  );

  // SaaS Admin: Update support ticket status
  app.post(
    '/api/admin/tickets/status',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const ticketId = String(req.body?.ticketId ?? '').trim();
      const status = String(req.body?.status ?? 'fechado').trim();
      if (!ticketId) {
        res.status(400).json({ error: 'ID do bilhete em falta.' });
        return;
      }
      await pool.query(
        `UPDATE support_tickets SET status = $1 WHERE id = $2`,
        [status, ticketId]
      );
      res.json({ ok: true, message: `Estado do bilhete atualizado para ${status}.` });
    })
  );

  // SaaS Admin: Suspend or Reactivate a User Account
  app.post(
    '/api/admin/users/status',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const targetId = String(req.body?.targetId ?? '').trim();
      const isSuspended = Boolean(req.body?.isSuspended);

      if (!targetId) {
        res.status(400).json({ error: 'ID de utilizador alvo não informado.' });
        return;
      }

      await pool.query(
        `UPDATE users SET is_suspended = $1, updated_at = NOW() WHERE id = $2`,
        [isSuspended, targetId]
      );

      res.json({
        ok: true,
        message: isSuspended ? 'Conta do utilizador suspensa com sucesso.' : 'Conta do utilizador reativada.',
      });
    })
  );

  // SaaS Admin: Reset a Customer's Password
  app.post(
    '/api/admin/users/reset-password',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const targetId = String(req.body?.targetId ?? '').trim();
      const newPassword = String(req.body?.newPassword ?? '').trim();

      if (!targetId || newPassword.length < 6) {
        res.status(400).json({ error: 'ID inválido ou nova senha com menos de 6 caracteres.' });
        return;
      }

      const hash = hashPassword(newPassword);
      await pool.query(
        `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
        [hash, targetId]
      );

      res.json({ ok: true, message: 'Senha do utilizador redefinida com sucesso!' });
    })
  );

  // SaaS Admin: List all subscriptions & M-Pesa payments
  app.get(
    '/api/admin/subscriptions',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const rows = await pool.query(
        `SELECT s.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email
         FROM subscriptions s
         JOIN users u ON s.user_id = u.id
         ORDER BY s.updated_at DESC
         LIMIT 100`
      );

      const subscriptions = rows.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        userName: String(r.user_name),
        userPhone: String(r.user_phone),
        userEmail: String(r.user_email ?? ''),
        plan: String(r.plan),
        pendingPlan: r.pending_plan ? String(r.pending_plan) : null,
        status: String(r.status),
        billingCycle: String(r.billing_cycle),
        currency: String(r.currency),
        pricePaid: Number(r.price_paid ?? 0),
        paymentMethod: String(r.payment_method),
        paymentPhone: String(r.payment_phone ?? ''),
        paymentReference: String(r.payment_reference ?? ''),
        startedAt: new Date(String(r.started_at)).toISOString(),
        expiresAt: r.expires_at ? new Date(String(r.expires_at)).toISOString() : null,
      }));

      res.json({ ok: true, subscriptions });
    })
  );

  // SaaS Admin: Approve Payment & Activate Subscription
  app.post(
    '/api/admin/subscriptions/approve',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const targetId = String(req.body?.targetId ?? '').trim();
      const plan = String(req.body?.plan ?? 'pro').toLowerCase();
      const cycle = String(req.body?.billingCycle ?? 'monthly').toLowerCase();
      const days = cycle === 'yearly' ? 365 : 30;

      if (!targetId) {
        res.status(400).json({ error: 'ID de utilizador ou subscrição não informado.' });
        return;
      }

      // Check if targetId is a subscription ID or user ID
      const existingSub = await pool.query(
        `SELECT id, user_id FROM subscriptions WHERE id = $1 OR user_id = $1 LIMIT 1`,
        [targetId]
      );

      let actualUserId = targetId;
      if (existingSub.rows[0]) {
        actualUserId = String(existingSub.rows[0].user_id);
      } else {
        const userCheck = await pool.query(`SELECT id FROM users WHERE id = $1`, [targetId]);
        if (!userCheck.rows[0]) {
          res.status(404).json({ error: 'Utilizador ou subscrição não encontrada.' });
          return;
        }
        actualUserId = String(userCheck.rows[0].id);
      }

      await ensureSubscription(actualUserId);

      // Deterministic expiration calculation in JavaScript (eliminates PostgreSQL interval cast errors)
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      const officialPrice =
        plan === 'business'
          ? cycle === 'yearly'
            ? 7670
            : 799
          : cycle === 'yearly'
            ? 2149
            : 199;

      await pool.query(
        `UPDATE subscriptions
         SET plan = $1,
             pending_plan = NULL,
             status = 'active',
             billing_cycle = $2,
             started_at = NOW(),
             expires_at = $3,
             price_paid = CASE WHEN price_paid > 0 THEN price_paid ELSE $4 END,
             updated_at = NOW()
         WHERE user_id = $5`,
        [plan, cycle, expiresAt, officialPrice, actualUserId]
      );

      res.json({
        ok: true,
        message: `Subscrição aprovada com sucesso! Plano ${plan.toUpperCase()} ativado por ${days} dias.`,
      });
    })
  );

  // SaaS Admin: Global Announcements (Broadcast)
  app.get(
    '/api/admin/announcements',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const resAnn = await pool.query(
        `SELECT * FROM announcements ORDER BY created_at DESC LIMIT 50`
      );
      res.json({
        ok: true,
        announcements: resAnn.rows.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          message: String(r.message),
          severity: String(r.severity),
          isActive: Boolean(r.is_active),
          createdAt: new Date(String(r.created_at)).toISOString(),
        })),
      });
    })
  );

  app.post(
    '/api/admin/announcements',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const title = String(req.body?.title ?? '').trim();
      const message = String(req.body?.message ?? '').trim();
      const severity = String(req.body?.severity ?? 'info').trim();

      if (!title || !message) {
        res.status(400).json({ error: 'Título e mensagem do comunicado são obrigatórios.' });
        return;
      }

      const id = `ann_${crypto.randomUUID()}`;
      await pool.query(
        `INSERT INTO announcements (id, title, message, severity, is_active, created_at)
         VALUES ($1, $2, $3, $4, TRUE, NOW())`,
        [id, title, message, severity]
      );

      res.json({ ok: true, message: 'Comunicado global publicado com sucesso!' });
    })
  );

  app.delete(
    '/api/admin/announcements/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const id = String(req.params.id ?? '').trim();
      await pool.query('DELETE FROM announcements WHERE id = $1', [id]);
      res.json({ ok: true, message: 'Comunicado removido.' });
    })
  );

  // Public/Client Announcements for all apps
  app.get(
    '/api/announcements',
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const resAnn = await pool.query(
        `SELECT id, title, message, severity, created_at
         FROM announcements
         WHERE is_active = TRUE
         ORDER BY created_at DESC
         LIMIT 5`
      );
      res.json({
        ok: true,
        announcements: resAnn.rows.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          message: String(r.message),
          severity: String(r.severity),
          createdAt: new Date(String(r.created_at)).toISOString(),
        })),
      });
    })
  );

  // Public Platform Settings (Festive theme & Black Friday / Promo configuration)
  app.get(
    '/api/public/settings',
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const sRes = await pool.query(`SELECT * FROM platform_settings WHERE id = 'default' LIMIT 1`);
      const row = sRes.rows[0];
      const promoEndsAt = row?.promo_ends_at ? new Date(String(row.promo_ends_at)).toISOString() : null;
      const isPromoExpired = Boolean(promoEndsAt && new Date(promoEndsAt).getTime() <= Date.now());
      res.json({
        ok: true,
        settings: {
          festiveThemeEnabled: row ? Boolean(row.festive_theme_enabled) : true,
          promoActive: Boolean(row?.promo_active) && !isPromoExpired,
          promoBadge: String(row?.promo_badge ?? 'Black Friday'),
          promoTitle: String(row?.promo_title ?? 'Oferta Especial Black Friday'),
          promoMonthlyPrice: Number(row?.promo_monthly_price ?? 99),
          promoYearlyPrice: Number(row?.promo_yearly_price ?? 1599),
          promoMonthlyUrl: String(row?.promo_monthly_url ?? ''),
          promoYearlyUrl: String(row?.promo_yearly_url ?? ''),
          promoMonthlyProductId: String(row?.promo_monthly_product_id ?? ''),
          promoYearlyProductId: String(row?.promo_yearly_product_id ?? ''),
          promoEndsAt,
        },
      });
    })
  );

  // SaaS Admin: Platform Settings (Get & Update Festive/Black Friday)
  app.get(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      await pool.query(
        `INSERT INTO platform_settings (id, festive_theme_enabled, promo_active)
         VALUES ('default', TRUE, FALSE)
         ON CONFLICT (id) DO NOTHING`
      );
      const sRes = await pool.query(`SELECT * FROM platform_settings WHERE id = 'default' LIMIT 1`);
      const row = sRes.rows[0];
      res.json({
        ok: true,
        settings: {
          festiveThemeEnabled: Boolean(row.festive_theme_enabled),
          promoActive: Boolean(row.promo_active),
          promoBadge: String(row.promo_badge ?? 'Black Friday'),
          promoTitle: String(row.promo_title ?? 'Oferta Especial Black Friday'),
          promoMonthlyPrice: Number(row.promo_monthly_price ?? 99),
          promoYearlyPrice: Number(row.promo_yearly_price ?? 1599),
          promoMonthlyUrl: String(row.promo_monthly_url ?? ''),
          promoYearlyUrl: String(row.promo_yearly_url ?? ''),
          promoMonthlyProductId: String(row.promo_monthly_product_id ?? ''),
          promoYearlyProductId: String(row.promo_yearly_product_id ?? ''),
          promoEndsAt: row.promo_ends_at ? new Date(String(row.promo_ends_at)).toISOString() : null,
        },
      });
    })
  );

  app.put(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const body = (req.body || {}) as Record<string, unknown>;
      const festiveThemeEnabled = Boolean(body.festiveThemeEnabled);
      const promoActive = Boolean(body.promoActive);
      const promoBadge = String(body.promoBadge ?? 'Black Friday').trim().slice(0, 40) || 'Black Friday';
      const promoTitle =
        String(body.promoTitle ?? 'Oferta Especial Black Friday').trim().slice(0, 120) ||
        'Oferta Especial Black Friday';
      const promoMonthlyPrice = Math.max(1, Number(body.promoMonthlyPrice ?? 99) || 99);
      const promoYearlyPrice = Math.max(1, Number(body.promoYearlyPrice ?? 1599) || 1599);
      const promoMonthlyUrl = String(body.promoMonthlyUrl ?? '').trim().slice(0, 300);
      const promoYearlyUrl = String(body.promoYearlyUrl ?? '').trim().slice(0, 300);
      const extractProductId = (url: string, explicit: unknown): string => {
        const exp = String(explicit ?? '').trim();
        if (exp) return exp;
        const m = url.match(/checkout\.escalepay\.com\/([A-Za-z0-9_-]+)/);
        return m ? m[1] : '';
      };
      const promoMonthlyProductId = extractProductId(promoMonthlyUrl, body.promoMonthlyProductId);
      const promoYearlyProductId = extractProductId(promoYearlyUrl, body.promoYearlyProductId);
      const promoEndsAtRaw = typeof body.promoEndsAt === 'string' && body.promoEndsAt.trim()
        ? new Date(body.promoEndsAt.trim())
        : null;
      const promoEndsAt = promoEndsAtRaw && !Number.isNaN(promoEndsAtRaw.getTime())
        ? promoEndsAtRaw.toISOString()
        : null;

      await pool.query(
        `INSERT INTO platform_settings (
           id, festive_theme_enabled, promo_active, promo_badge, promo_title,
           promo_monthly_price, promo_yearly_price, promo_monthly_url, promo_yearly_url,
           promo_monthly_product_id, promo_yearly_product_id, promo_ends_at, updated_at
         )
         VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
         ON CONFLICT (id) DO UPDATE SET
           festive_theme_enabled = EXCLUDED.festive_theme_enabled,
           promo_active = EXCLUDED.promo_active,
           promo_badge = EXCLUDED.promo_badge,
           promo_title = EXCLUDED.promo_title,
           promo_monthly_price = EXCLUDED.promo_monthly_price,
           promo_yearly_price = EXCLUDED.promo_yearly_price,
           promo_monthly_url = EXCLUDED.promo_monthly_url,
           promo_yearly_url = EXCLUDED.promo_yearly_url,
           promo_monthly_product_id = EXCLUDED.promo_monthly_product_id,
           promo_yearly_product_id = EXCLUDED.promo_yearly_product_id,
           promo_ends_at = EXCLUDED.promo_ends_at,
           updated_at = NOW()`,
        [
          festiveThemeEnabled,
          promoActive,
          promoBadge,
          promoTitle,
          promoMonthlyPrice,
          promoYearlyPrice,
          promoMonthlyUrl,
          promoYearlyUrl,
          promoMonthlyProductId,
          promoYearlyProductId,
          promoEndsAt,
        ]
      );

      res.json({
        ok: true,
        message: 'Configurações da campanha e tema atualizadas!',
        settings: {
          festiveThemeEnabled,
          promoActive,
          promoBadge,
          promoTitle,
          promoMonthlyPrice,
          promoYearlyPrice,
          promoMonthlyUrl,
          promoYearlyUrl,
          promoMonthlyProductId,
          promoYearlyProductId,
          promoEndsAt,
        },
      });
    })
  );

  // Client Real-Time Support Messages (Inbox & Reply, strictly scoped to req.authUser)
  app.get(
    '/api/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const pool = getPool();
      const rowsRes = await pool.query(
        `SELECT id, user_id, sender_role, sender_name, category, title, body,
                is_read_by_user, is_read_by_admin, created_at
         FROM support_messages
         WHERE user_id = $1
         ORDER BY created_at ASC
         LIMIT 100`,
        [user.id]
      );
      const messages = rowsRes.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        senderRole: String(r.sender_role) as 'admin' | 'user',
        senderName: String(r.sender_name ?? ''),
        category: String(r.category ?? 'geral'),
        title: String(r.title ?? ''),
        body: String(r.body),
        isReadByUser: Boolean(r.is_read_by_user),
        isReadByAdmin: Boolean(r.is_read_by_admin),
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
      const unreadCount = messages.filter((m) => m.senderRole === 'admin' && !m.isReadByUser).length;
      res.json({ ok: true, messages, unreadCount });
    })
  );

  app.post(
    '/api/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const pool = getPool();
      const bodyObj = (req.body || {}) as Record<string, unknown>;
      const text = typeof bodyObj.body === 'string' ? bodyObj.body.trim() : '';
      const title = typeof bodyObj.title === 'string' ? bodyObj.title.trim().slice(0, 120) : 'Resposta do Cliente';
      const category = typeof bodyObj.category === 'string' ? bodyObj.category.trim().slice(0, 40) : 'suporte';
      if (text.length < 2 || text.length > 2000) {
        res.status(400).json({ error: 'A mensagem deve ter entre 2 e 2000 caracteres.' });
        return;
      }
      const id = `msg_${crypto.randomUUID()}`;
      const ins = await pool.query(
        `INSERT INTO support_messages (
           id, user_id, sender_role, sender_name, category, title, body,
           is_read_by_user, is_read_by_admin, created_at
         )
         VALUES ($1, $2, 'user', $3, $4, $5, $6, TRUE, FALSE, NOW())
         RETURNING *`,
        [id, user.id, user.name, category, title, text]
      );
      const r = ins.rows[0];
      res.status(201).json({
        ok: true,
        message: {
          id: String(r.id),
          userId: String(r.user_id),
          senderRole: 'user',
          senderName: String(r.sender_name),
          category: String(r.category),
          title: String(r.title),
          body: String(r.body),
          isReadByUser: true,
          isReadByAdmin: false,
          createdAt: new Date(String(r.created_at)).toISOString(),
        },
      });
    })
  );

  app.post(
    '/api/messages/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = req.authUser!;
      const pool = getPool();
      await pool.query(
        `UPDATE support_messages
         SET is_read_by_user = TRUE
         WHERE user_id = $1 AND sender_role = 'admin' AND is_read_by_user = FALSE`,
        [user.id]
      );
      res.json({ ok: true });
    })
  );

  // SaaS Admin: Real-Time Support Messages (List, Mark Read, Send Individual or Segmented Broadcast)
  app.get(
    '/api/admin/messages',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const filterUserId = typeof req.query.recipientId === 'string' ? req.query.recipientId.trim() : '';
      const rowsRes = filterUserId
        ? await pool.query(
            `SELECT m.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email
             FROM support_messages m
             JOIN users u ON m.user_id = u.id
             WHERE m.user_id = $1
             ORDER BY m.created_at ASC
             LIMIT 200`,
            [filterUserId]
          )
        : await pool.query(
            `SELECT m.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email
             FROM support_messages m
             JOIN users u ON m.user_id = u.id
             ORDER BY m.created_at DESC
             LIMIT 200`
          );

      res.json({
        ok: true,
        messages: rowsRes.rows.map((r) => ({
          id: String(r.id),
          userId: String(r.user_id),
          userName: String(r.user_name ?? ''),
          userPhone: String(r.user_phone ?? ''),
          userEmail: String(r.user_email ?? ''),
          senderRole: String(r.sender_role) as 'admin' | 'user',
          senderName: String(r.sender_name ?? ''),
          category: String(r.category ?? 'geral'),
          title: String(r.title ?? ''),
          body: String(r.body),
          isReadByUser: Boolean(r.is_read_by_user),
          isReadByAdmin: Boolean(r.is_read_by_admin),
          createdAt: new Date(String(r.created_at)).toISOString(),
        })),
      });
    })
  );

  app.post(
    '/api/admin/messages/read',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const recipientId = typeof req.body?.recipientId === 'string' ? req.body.recipientId.trim() : '';
      if (!recipientId) {
        res.status(400).json({ error: 'recipientId é obrigatório.' });
        return;
      }
      await pool.query(
        `UPDATE support_messages
         SET is_read_by_admin = TRUE
         WHERE user_id = $1 AND sender_role = 'user' AND is_read_by_admin = FALSE`,
        [recipientId]
      );
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/admin/messages/send',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const adminUser = req.authUser!;
      const pool = getPool();
      const bodyObj = (req.body || {}) as Record<string, unknown>;
      const target = String(bodyObj.target ?? 'individual');
      const targetRecipientId = typeof bodyObj.recipientId === 'string' ? bodyObj.recipientId.trim() : '';
      const category = typeof bodyObj.category === 'string' ? bodyObj.category.trim().slice(0, 40) : 'geral';
      const title = typeof bodyObj.title === 'string' ? bodyObj.title.trim().slice(0, 120) : '';
      const text = typeof bodyObj.body === 'string' ? bodyObj.body.trim() : '';

      if (text.length < 2 || text.length > 2000) {
        res.status(400).json({ error: 'A mensagem deve ter entre 2 e 2000 caracteres.' });
        return;
      }

      let recipientIds: string[] = [];
      if (target === 'individual') {
        if (!targetRecipientId) {
          res.status(400).json({ error: 'Selecione um utilizador para envio individual.' });
          return;
        }
        const uCheck = await pool.query(`SELECT id FROM users WHERE id = $1 LIMIT 1`, [targetRecipientId]);
        if (uCheck.rows.length === 0) {
          res.status(404).json({ error: 'Utilizador não encontrado.' });
          return;
        }
        recipientIds = [targetRecipientId];
      } else if (target === 'trialing') {
        const uRes = await pool.query(
          `SELECT u.id FROM users u
           LEFT JOIN subscriptions s ON u.id = s.user_id
           WHERE COALESCE(u.is_admin, FALSE) = FALSE
             AND COALESCE(s.plan, 'free') = 'free'
             AND COALESCE(s.status, 'trialing') = 'trialing'`
        );
        recipientIds = uRes.rows.map((r) => String(r.id));
      } else if (target === 'expiring_soon') {
        const uRes = await pool.query(
          `SELECT u.id FROM users u
           JOIN subscriptions s ON u.id = s.user_id
           WHERE COALESCE(u.is_admin, FALSE) = FALSE
             AND s.expires_at IS NOT NULL
             AND s.expires_at > NOW()
             AND s.expires_at <= NOW() + INTERVAL '3 days'`
        );
        recipientIds = uRes.rows.map((r) => String(r.id));
      } else if (target === 'pro') {
        const uRes = await pool.query(
          `SELECT u.id FROM users u
           JOIN subscriptions s ON u.id = s.user_id
           WHERE COALESCE(u.is_admin, FALSE) = FALSE
             AND s.plan = 'pro' AND s.status = 'active'`
        );
        recipientIds = uRes.rows.map((r) => String(r.id));
      } else {
        // 'all'
        const uRes = await pool.query(
          `SELECT id FROM users WHERE COALESCE(is_admin, FALSE) = FALSE`
        );
        recipientIds = uRes.rows.map((r) => String(r.id));
      }

      if (recipientIds.length === 0) {
        res.status(400).json({ error: 'Nenhum utilizador encontrado para este segmento.' });
        return;
      }

      for (const uid of recipientIds) {
        const msgId = `msg_${crypto.randomUUID()}`;
        await pool.query(
          `INSERT INTO support_messages (
             id, user_id, sender_role, sender_name, category, title, body,
             is_read_by_user, is_read_by_admin, created_at
           )
           VALUES ($1, $2, 'admin', $3, $4, $5, $6, FALSE, TRUE, NOW())`,
          [msgId, uid, adminUser.name, category, title || 'Mensagem do Suporte FinTrack', text]
        );
      }

      res.status(201).json({
        ok: true,
        sentCount: recipientIds.length,
        message:
          recipientIds.length === 1
            ? 'Mensagem enviada ao utilizador com sucesso!'
            : `Mensagem enviada para ${recipientIds.length} utilizadores com sucesso!`,
      });
    })
  );

  // SaaS Admin: Setup Status (Checks if initial admin setup is required)
  app.get(
    '/api/admin/setup-status',
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const countRes = await pool.query(
        'SELECT COUNT(*)::int AS count FROM users WHERE is_admin = TRUE'
      );
      const adminCount = Number(countRes.rows[0]?.count || 0);
      res.json({
        ok: true,
        needsSetup: adminCount === 0,
        adminCount,
      });
    })
  );

  // SaaS Admin: Initial Bootstrap Setup (Create Default Admin on First Run)
  app.post(
    '/api/admin/setup',
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const countRes = await pool.query(
        'SELECT COUNT(*)::int AS count FROM users WHERE is_admin = TRUE'
      );
      const adminCount = Number(countRes.rows[0]?.count || 0);
      if (adminCount > 0) {
        res.status(403).json({
          error: 'O administrador padrão já foi configurado no sistema.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

      if (!name) {
        res.status(400).json({ error: 'O nome completo é obrigatório.' });
        return;
      }
      if (!phone) {
        res.status(400).json({ error: 'O número de telefone é obrigatório.' });
        return;
      }
      const phoneNormalized = normalizePhone(phone);
      if (phoneNormalized.length < 9) {
        res.status(400).json({
          error: 'Informe um número de telefone moçambicano válido (ex: +258 84 123 4567).',
        });
        return;
      }
      if (email && !isValidEmailFormat(email)) {
        res.status(400).json({ error: 'Formato de e-mail inválido.' });
        return;
      }
      if (!password || password.length < 6) {
        res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'A senha e a confirmação de senha não coincidem.' });
        return;
      }

      const emailNormalized = email.toLowerCase().trim();
      const nowIso = new Date().toISOString();
      const userId = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const passwordHash = hashPassword(password);

      const userRes = await pool.query(
        `INSERT INTO users (
          id, name, phone, phone_normalized, email, email_normalized, address,
          avatar_data_url, avatar_s3_key, password_hash, accepted_terms_at, is_demo, is_admin, is_suspended, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, 'Administração Central', '', '', $7, $8, FALSE, TRUE, FALSE, $8, $8)
        RETURNING *`,
        [userId, name, phone, phoneNormalized, email, emailNormalized, passwordHash, nowIso]
      );

      const user = rowToUser(userRes.rows[0]);
      const workspace = await ensureWorkspace(userId);
      const token = await createSessionToken(userId);
      const sanitized = await sanitizeUser(user);

      res.status(201).json({
        ok: true,
        token,
        user: sanitized,
        workspace,
        message: 'Administrador padrão configurado com sucesso! Bem-vindo ao FinTrack.',
      });
    })
  );

  // SaaS Admin: Create a new Administrator / System User
  app.post(
    '/api/admin/create-admin',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const name = String(req.body?.name ?? '').trim();
      const phone = String(req.body?.phone ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '').trim();

      if (!name || !phone || password.length < 6) {
        res.status(400).json({ error: 'Nome, telefone e senha (mínimo 6 caracteres) são obrigatórios.' });
        return;
      }

      const phoneNormalized = normalizePhone(phone);
      const emailNormalized = email.toLowerCase().trim();
      const existRes = await pool.query(
        `SELECT id FROM users WHERE phone_normalized = $1 OR (email_normalized <> '' AND email_normalized = $2)`,
        [phoneNormalized, emailNormalized]
      );
      if (existRes.rows.length > 0) {
        res.status(400).json({ error: 'Este número de telefone ou e-mail já está registado.' });
        return;
      }

      const id = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const hash = hashPassword(password);
      const nowIso = new Date().toISOString();
      await pool.query(
        `INSERT INTO users (
          id, name, phone, phone_normalized, email, email_normalized, address,
          avatar_data_url, avatar_s3_key, password_hash, accepted_terms_at, is_demo, is_admin, is_suspended, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, 'Administração FinTrack', '', '', $7, $8, FALSE, TRUE, FALSE, $8, $8)`,
        [id, name, phone, phoneNormalized, email, emailNormalized, hash, nowIso]
      );

      await ensureWorkspace(id);
      res.json({ ok: true, message: `Administrador ${name} criado com sucesso!` });
    })
  );


  // Public: Active Subscription Plans for Landing Page & Pricing
  app.get(
    '/api/public/plans',
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const plansRes = await pool.query(
        `SELECT * FROM subscription_plans
         WHERE is_active = TRUE AND slug <> 'business'
         ORDER BY display_order ASC, price_monthly ASC`
      );
      const plans = plansRes.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        slug: String(r.slug),
        description: String(r.description ?? ''),
        priceMonthly: Number(r.price_monthly ?? 0),
        priceYearly: Number(r.price_yearly ?? 0),
        currency: String(r.currency ?? 'MZN'),
        features: Array.isArray(r.features)
          ? r.features
          : typeof r.features === 'string'
            ? JSON.parse(r.features)
            : [],
        isPopular: Boolean(r.is_popular),
        isActive: Boolean(r.is_active),
        displayOrder: Number(r.display_order ?? 0),
        createdAt: new Date(String(r.created_at)).toISOString(),
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      }));
      res.json({ ok: true, plans });
    })
  );

  // SaaS Admin: List all subscription plans (active & inactive)
  app.get(
    '/api/admin/plans',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const pool = getPool();
      const plansRes = await pool.query(
        `SELECT * FROM subscription_plans ORDER BY display_order ASC, created_at ASC`
      );
      const plans = plansRes.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        slug: String(r.slug),
        description: String(r.description ?? ''),
        priceMonthly: Number(r.price_monthly ?? 0),
        priceYearly: Number(r.price_yearly ?? 0),
        currency: String(r.currency ?? 'MZN'),
        features: Array.isArray(r.features)
          ? r.features
          : typeof r.features === 'string'
            ? JSON.parse(r.features)
            : [],
        isPopular: Boolean(r.is_popular),
        isActive: Boolean(r.is_active),
        displayOrder: Number(r.display_order ?? 0),
        createdAt: new Date(String(r.created_at)).toISOString(),
        updatedAt: new Date(String(r.updated_at)).toISOString(),
      }));
      res.json({ ok: true, plans });
    })
  );

  // SaaS Admin: Create a new subscription plan
  app.post(
    '/api/admin/plans',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const name = String(req.body?.name ?? '').trim();
      const slugRaw = String(req.body?.slug ?? name).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      const slug = slugRaw || `plan-${Date.now()}`;
      const description = String(req.body?.description ?? '').trim();
      const priceMonthly = Math.max(0, Number(req.body?.priceMonthly ?? 0));
      const priceYearly = Math.max(0, Number(req.body?.priceYearly ?? priceMonthly * 10));
      const currency = String(req.body?.currency ?? 'MZN').trim().toUpperCase();
      const features = Array.isArray(req.body?.features) ? req.body.features : [];
      const isPopular = Boolean(req.body?.isPopular);
      const isActive = req.body?.isActive !== false;
      const displayOrder = Number(req.body?.displayOrder ?? 99);

      if (!name) {
        res.status(400).json({ error: 'Nome do plano é obrigatório.' });
        return;
      }

      const id = `plan_${crypto.randomUUID()}`;
      await pool.query(
        `INSERT INTO subscription_plans (
          id, name, slug, description, price_monthly, price_yearly, currency, features, is_popular, is_active, display_order, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, NOW(), NOW())`,
        [
          id,
          name,
          slug,
          description,
          priceMonthly,
          priceYearly,
          currency,
          JSON.stringify(features),
          isPopular,
          isActive,
          displayOrder,
        ]
      );

      res.status(201).json({ ok: true, message: `Plano "${name}" criado com sucesso!`, id });
    })
  );

  // SaaS Admin: Update an existing subscription plan
  app.put(
    '/api/admin/plans/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const planId = String(req.params.id ?? '').trim();
      const name = String(req.body?.name ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const priceMonthly = Math.max(0, Number(req.body?.priceMonthly ?? 0));
      const priceYearly = Math.max(0, Number(req.body?.priceYearly ?? priceMonthly * 10));
      const currency = String(req.body?.currency ?? 'MZN').trim().toUpperCase();
      const features = Array.isArray(req.body?.features) ? req.body.features : [];
      const isPopular = Boolean(req.body?.isPopular);
      const isActive = Boolean(req.body?.isActive);
      const displayOrder = Number(req.body?.displayOrder ?? 0);

      if (!planId || !name) {
        res.status(400).json({ error: 'ID e Nome do plano são obrigatórios.' });
        return;
      }

      await pool.query(
        `UPDATE subscription_plans
         SET name = $1,
             description = $2,
             price_monthly = $3,
             price_yearly = $4,
             currency = $5,
             features = $6::jsonb,
             is_popular = $7,
             is_active = $8,
             display_order = $9,
             updated_at = NOW()
         WHERE id = $10`,
        [
          name,
          description,
          priceMonthly,
          priceYearly,
          currency,
          JSON.stringify(features),
          isPopular,
          isActive,
          displayOrder,
          planId,
        ]
      );

      res.json({ ok: true, message: `Plano "${name}" atualizado com sucesso!` });
    })
  );

  // SaaS Admin: Delete a subscription plan
  app.delete(
    '/api/admin/plans/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const pool = getPool();
      const planId = String(req.params.id ?? '').trim();

      if (!planId) {
        res.status(400).json({ error: 'ID do plano em falta.' });
        return;
      }

      // Proteger o plano base gratuito
      const checkRes = await pool.query('SELECT slug FROM subscription_plans WHERE id = $1', [planId]);
      if (checkRes.rows[0]?.slug === 'free') {
        res.status(400).json({ error: 'O plano Gratuito base não pode ser eliminado.' });
        return;
      }

      await pool.query('DELETE FROM subscription_plans WHERE id = $1', [planId]);
      res.json({ ok: true, message: 'Plano eliminado com sucesso.' });
    })
  );

  return app;
}

/**
 * Attaches the JSON error handler for Postgres and unexpected server errors.
 */
export function attachErrorHandler(app: express.Express): void {
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const pgErr = err as { code?: string };
    if (pgErr?.code === '23505') {
      res.status(409).json({ error: 'Registo duplicado. Verifique os dados informados.' });
      return;
    }
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro interno do servidor. Tente novamente.' });
    }
  });
}
