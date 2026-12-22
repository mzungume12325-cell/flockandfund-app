import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.TZ = "America/Chicago";
const { wholeDays } = await import("../../src/helpers/announcementDates.ts");

// The shared banner's own check.
const shows = (config: { startDate?: string; endDate?: string }, now: Date) => {
  const c = wholeDays(config)!;
  return !(c.startDate && now < new Date(c.startDate)) && !(c.endDate && now > new Date(c.endDate));
};

describe("announcement bar dates", () => {
  it("runs in Chicago here", () => assert.equal(new Date(2026, 11, 22).toISOString(), "2026-12-22T06:00:00.000Z"));

  it("shows a one-day announcement for the whole of that day and no other", () => {
    const eve = { text: "Christmas Eve service tonight at 6", startDate: "2026-12-24", endDate: "2026-12-24" };
    assert.equal(shows(eve, new Date(2026, 11, 23, 18, 0)), false);
    assert.equal(shows(eve, new Date(2026, 11, 24, 0, 0)), true);
    assert.equal(shows(eve, new Date(2026, 11, 24, 21, 0)), true);
    assert.equal(shows(eve, new Date(2026, 11, 25, 0, 0)), false);
  });

  it("leaves full moments, missing dates and no announcement alone", () => {
    const config = { text: "Hi", startDate: "2026-12-24T18:00:00Z" };
    assert.deepEqual(wholeDays(config), config);
    assert.deepEqual(wholeDays({ text: "Hi" }), { text: "Hi" });
    assert.equal(wholeDays(null), null);
  });
});
