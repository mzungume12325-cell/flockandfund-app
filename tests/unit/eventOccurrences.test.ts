import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { EventHelper } from "@churchapps/helpers";
import "../setup/unitModules.mjs";

const { buildOccurrences, nextOccurrence, seriesRule, timeRange } = await import("../../src/helpers/EventOccurrences.ts");
await EventHelper.ensureInitialized();

const chicago = "America/Chicago";
const at = (iso: string) => new Date(iso) as Date;
// Wednesdays 7-8 PM and Sundays 10-11 AM in Chicago, both begun in winter.
const study = { id: "W", start: at("2026-12-03T01:00:00Z"), end: at("2026-12-03T02:00:00Z"), recurrenceRule: "FREQ=WEEKLY;INTERVAL=1;BYDAY=WE" };
const service = { id: "S", start: at("2026-12-06T16:00:00Z"), end: at("2026-12-06T17:00:00Z"), recurrenceRule: "FREQ=WEEKLY;INTERVAL=1;BYDAY=SU" };
const next = (event: object, now: string, zone?: string) => nextOccurrence(event, zone, at(now))?.start.toISOString();

describe("in a Chicago visitor's browser", () => {
  beforeEach(() => { process.env.TZ = chicago; });

  it("runs in Chicago here", () => assert.equal(new Date(2026, 11, 22).toISOString(), "2026-12-22T06:00:00.000Z"));

  it("keeps today's service on the site until it ends", () => {
    assert.equal(next(service, "2026-12-27T14:00:00Z"), "2026-12-27T16:00:00.000Z", "8 AM");
    assert.equal(next(service, "2026-12-27T16:30:00Z"), "2026-12-27T16:00:00.000Z", "10:30 AM, under way");
    assert.equal(next(service, "2026-12-27T17:01:00Z"), "2027-01-03T16:00:00.000Z", "11:01 AM, over");
    assert.equal(next(study, "2026-12-23T20:01:00Z"), "2026-12-24T01:00:00.000Z", "2:01 PM Wednesday");
  });

  it("does not list a date after the window", () => {
    const list = buildOccurrences([study], at("2026-12-23T12:00:00Z"), at("2026-12-30T23:00:00Z"));
    assert.deepEqual(list.map((o: { start: Date }) => o.start.toISOString()), ["2026-12-24T01:00:00.000Z"]);
  });
});

for (const [where, zone] of [["on the UTC server", "UTC"], ["in a visitor's browser in Tokyo", "Asia/Tokyo"]]) {
  describe("with the church's zone, " + where, () => {
    beforeEach(() => { process.env.TZ = zone; });

    it("puts the Wednesday evening study on Wednesday", () => {
      assert.equal(next(study, "2026-12-29T18:00:00Z", chicago), "2026-12-31T01:00:00.000Z");
    });

    it("keeps 10 AM at 10 AM after the clocks change", () => {
      assert.equal(next(service, "2027-07-01T12:00:00Z", chicago), "2027-07-04T15:00:00.000Z");
    });

    it("leaves out a cancelled evening and keeps the ones beside it", () => {
      const event = { ...study, exceptionDates: ["2026-12-24T01:00:00.000Z"] };
      const list = buildOccurrences([event], at("2026-12-16T12:00:00Z"), at("2027-01-01T00:00:00Z"), 5, chicago);
      assert.deepEqual(list.map((o: { start: Date }) => o.start.toISOString()), ["2026-12-17T01:00:00.000Z", "2026-12-31T01:00:00.000Z"]);
    });

    it("keeps the last evening of a series that ends that day, whichever way its end was saved", () => {
      for (const until of ["20261230T180000Z", "20261230T235959Z"]) {
        const event = { ...study, recurrenceRule: study.recurrenceRule + ";UNTIL=" + until };
        assert.equal(next(event, "2026-12-29T18:00:00Z", chicago), "2026-12-31T01:00:00.000Z", until);
        assert.equal(next(event, "2026-12-31T18:00:00Z", chicago), undefined, until);
      }
    });

    it("fills in the weekday from the church's day when the rule has none", () => {
      const event = { ...study, recurrenceRule: "FREQ=WEEKLY" };
      assert.equal(next(event, "2026-12-29T18:00:00Z", chicago), "2026-12-31T01:00:00.000Z");
      assert.equal(seriesRule(event, chicago).options.byweekday[0], 2);
    });

    it("prints the time on the church's clock", () => {
      assert.equal(timeRange(at("2026-12-25T01:00:00Z"), at("2026-12-25T02:00:00Z"), "en-US", chicago), "7:00 – 8:00 PM");
    });
  });
}
