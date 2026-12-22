import assert from "node:assert/strict";
import { describe, it } from "node:test";

process.env.TZ = "UTC";
const { churchZone, fromWall, longDay, toWall } = await import("../../src/helpers/churchZone.ts");
const chicago = "America/Chicago";

describe("the church's clock on a UTC server", () => {
  it("runs in UTC here", () => assert.equal(new Date(2026, 11, 22).toISOString(), "2026-12-22T00:00:00.000Z"));

  it("dates an evening blog post and an evening sermon on the day they went out", () => {
    assert.equal(longDay("2026-12-23T02:00:00.000Z", undefined, chicago), "December 22, 2026");
    assert.equal(longDay("2026-12-21T01:30:00.000Z", "en-US", chicago), "December 20, 2026");
  });

  it("keeps the day of dates saved at the church's midnight or noon", () => {
    assert.equal(longDay("2026-12-22T06:00:00.000Z", undefined, chicago), "December 22, 2026");
    assert.equal(longDay("2026-12-22T18:00:00.000Z", undefined, chicago), "December 22, 2026");
  });

  it("copes with no date, a bad date and no zone", () => {
    assert.equal(longDay(undefined, undefined, chicago), "");
    assert.equal(longDay("nope", undefined, chicago), "");
    assert.equal(longDay("2026-12-23T02:00:00.000Z"), "December 23, 2026");
  });

  it("takes only a real zone from the church lookup", () => {
    assert.equal(churchZone({ timeZone: chicago }), chicago);
    for (const church of [undefined, null, {}, { timeZone: "" }, { timeZone: "Central" }]) assert.equal(churchZone(church), undefined);
  });

  it("goes to the wall clock and back across both clock changes", () => {
    for (const at of ["2026-12-31T01:00:00.000Z", "2026-07-04T15:00:00.000Z", "2027-03-14T07:59:00.000Z", "2027-03-14T08:00:00.000Z", "2026-11-01T05:30:00.000Z", "2026-11-01T08:30:00.000Z"]) {
      assert.equal(fromWall(toWall(new Date(at), chicago), chicago).toISOString(), at);
    }
    // 2:30 AM does not exist on the spring change: an hour later, as Date does.
    assert.equal(fromWall(new Date("2027-03-14T02:30:00.000Z"), chicago).toISOString(), "2027-03-14T08:30:00.000Z");
  });
});

describe("which clock an event page shows", async () => {
  const { zoneNote } = await import("../../src/helpers/churchZone.ts");
  it("names the church's zone only to visitors on another clock", () => {
    const at = new Date("2026-12-24T01:00:00Z");
    assert.equal(zoneNote(at, "en-US", chicago), " CST"); // this test runs in UTC
    assert.equal(zoneNote(at, "en-US", "UTC"), "");
    assert.equal(zoneNote(at, "en-US", undefined), "");
  });
});
