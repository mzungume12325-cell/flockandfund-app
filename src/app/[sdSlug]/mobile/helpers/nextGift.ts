// When a recurring gift is taken next. Pure, so it can be unit-tested (tests/unit/nextGift.test.ts).

export interface GiftSchedule { billing_cycle_anchor?: number; plan?: { interval?: string; interval_count?: number } | null }

/**
 * Counted from the day it started, as Stripe does (in UTC): a gift that began on the 31st is taken on the last day of a
 * shorter month and goes back to the 31st after it.
 */
export const nextGiftDate = (sub: GiftSchedule, now = Date.now()): Date | null => {
  if (!sub.billing_cycle_anchor) return null;
  const unit = sub.plan?.interval || "month";
  const step = Math.max(1, sub.plan?.interval_count || 1);
  const anchor = new Date(sub.billing_cycle_anchor * 1000);
  for (let i = 0; i <= 2000; i++) {
    const next = new Date(anchor);
    if (unit === "day" || unit === "week") next.setUTCDate(next.getUTCDate() + i * step * (unit === "week" ? 7 : 1));
    else {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + i * step * (unit === "year" ? 12 : 1));
      const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(anchor.getUTCDate(), lastDay));
    }
    if (next.getTime() > now) return next;
  }
  return null;
};
