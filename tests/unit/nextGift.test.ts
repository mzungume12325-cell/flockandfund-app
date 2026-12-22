import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.TZ = "America/Chicago";
const { nextGiftDate } = await import("../../src/app/[sdSlug]/mobile/helpers/nextGift.ts");

const anchored = (start: Date, interval: string, interval_count = 1) => ({ billing_cycle_anchor: start.getTime() / 1000, plan: { interval, interval_count } });
const on = (sub: object, y: number, m: number, d: number) => {
  const next = nextGiftDate(sub, new Date(y, m - 1, d).getTime());
  return next && `${next.getFullYear()}-${next.getMonth() + 1}-${next.getDate()}`;
};

describe("next gift date", () => {
  it("takes a gift begun on the 31st on the last day of shorter months", () => {
    const sub = anchored(new Date(2026, 11, 31, 12), "month");
    assert.equal(on(sub, 2027, 2, 10), "2027-2-28");
    assert.equal(on(sub, 2027, 3, 10), "2027-3-31");
    assert.equal(on(sub, 2027, 4, 10), "2027-4-30");
  });

  it("counts months in UTC as Stripe does, for a gift begun in the evening", () => {
    // 8 PM on Dec 30 is already the 31st in UTC, so Stripe's February gift is Feb 28 UTC: the evening of the 27th here.
    assert.equal(on(anchored(new Date(2026, 11, 30, 20), "month"), 2027, 2, 10), "2027-2-27");
  });

  it("handles leap days, quarters and weeks", () => {
    const leap = anchored(new Date(2028, 1, 29, 12), "year");
    assert.equal(on(leap, 2029, 1, 1), "2029-2-28");
    assert.equal(on(leap, 2031, 12, 1), "2032-2-29");
    assert.equal(on(anchored(new Date(2026, 10, 30, 12), "month", 3), 2027, 1, 5), "2027-2-28");
    assert.equal(on(anchored(new Date(2026, 11, 23, 12), "week", 2), 2026, 12, 24), "2027-1-6");
  });

  it("gives the start date of a gift that has not begun, and nothing without one", () => {
    assert.equal(on(anchored(new Date(2027, 0, 1, 12), "month"), 2026, 12, 22), "2027-1-1");
    assert.equal(nextGiftDate({}), null);
  });
});
