/**
 * Dependency-free trial clock helpers shared by the Express backend (apiApp.ts)
 * and the React frontend (src/utils/finance.ts). Keep this file free of imports.
 */

/**
 * Computes remaining trial/plan days by calendar-day difference, so a trial created
 * yesterday shows 6 days today instead of staying at 7 for 24h (Math.ceil bug).
 * Returns 0 only when the expiration instant has been reached.
 */
export function computeTrialDaysRemaining(
  expiresAt: string | Date | null | undefined,
  now: Date | number | string = new Date()
): number {
  if (!expiresAt) return 0;
  const expireDate = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  const nowDate = now instanceof Date ? now : new Date(now);
  const expireMs = expireDate.getTime();
  const nowMs = nowDate.getTime();
  if (!Number.isFinite(expireMs) || !Number.isFinite(nowMs) || expireMs <= nowMs) {
    return 0;
  }
  const expireDayUtc = Date.UTC(
    expireDate.getUTCFullYear(),
    expireDate.getUTCMonth(),
    expireDate.getUTCDate()
  );
  const nowDayUtc = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );
  const calendarDiff = Math.round((expireDayUtc - nowDayUtc) / (1000 * 60 * 60 * 24));
  return Math.max(1, calendarDiff);
}
