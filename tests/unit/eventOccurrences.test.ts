import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { EventHelper } from "@churchapps/helpers";
import "../setup/unitModules.mjs";

const { buildOccurrences, nextOccurrence, pageWhen, seriesRule, tileWhen, timeRange } = await import("../../src/helpers/EventOccurrences.ts");
await EventHelper.ensureInitialized();

const chicago = "America/Chicago";
const at = (iso: string) => new Date(iso) as Date;
// Wednesdays 7-8 PM and Sundays 10-11 AM in Chicago, both begun in winter.
const study = { id: "W", start: at("2026-12-03T01:00:00Z"), end: at("2026-12-03T02:00:00Z"), recurrenceRule: "FREQ=WEEKLY;INTERVAL=1;BYDAY=WE" };
const service = { id: "S", start: at("2026-12-06T16:00:00Z"), end: at("2026-12-06T17:00:00Z"), recurrenceRule: "FREQ=WEEKLY;INTERVAL=1;BYDAY=SU" };
const once = (start: string, end?: string, extra: object = {}) => ({ event: { id: "E", start: at(start), end: end && at(end), ...extra }, start: at(start), end: end ? at(end) : new Date(at(start).getTime() + 3600000) });
const conference = once("2027-01-15T00:00:00Z", "2027-01-16T18:00:00Z");
const evening = once("2027-01-03T23:30:00Z", "2027-01-04T01:00:00Z");
const camp = once("2027-06-07T05:00:00Z", "2027-06-12T04:59:00Z", { allDay: true });
const fast = once("2027-06-14T05:00:00Z", "2027-06-15T04:59:00Z", { allDay: true });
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

  it("gives both days on a tile when the event ends on another day", () => {
    const line = (o: object) => tileWhen(o, chicago, "en-US").line;
    assert.equal(line(conference), "Thursday, Jan 14, 6:00 PM – Saturday, Jan 16, 12:00 PM");
    assert.equal(line(once("2027-01-01T04:00:00Z", "2027-01-01T06:30:00Z")), "Thursday, Dec 31, 10:00 PM – Friday, Jan 1, 12:30 AM");
    assert.equal(line(camp), "Monday, Jun 7 – Friday, Jun 11");
  });

  it("leaves a one-day event's tile as it was", () => {
    const line = (o: object) => tileWhen(o, chicago, "en-US").line;
    assert.equal(line(evening), "Sunday, 5:30 – 7:00 PM");
    assert.equal(line(fast), "Monday, Jun 14");
    assert.equal(line(once("2027-06-14T05:00:00Z", "2027-06-15T05:00:00Z", { allDay: true })), "Monday, Jun 14", "ends at midnight");
    assert.equal(line(once("2027-01-01T05:30:00Z")), "Thursday, 11:30 PM – 12:30 AM", "no end saved");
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

    it("gives an all-day event the church's days on a tile", () => {
      assert.deepEqual(tileWhen(camp, chicago, "en-US"), { line: "Monday, Jun 7 – Friday, Jun 11", badgeZone: chicago });
      assert.equal(tileWhen(fast, chicago, "en-US").line, "Monday, Jun 14");
    });

    it("gives both days on the event's page when it ends on another day", () => {
      const options = { locale: "en-US", timeZone: chicago };
      const text = "Thursday, January 14, 2027, 6:00 PM – Saturday, January 16, 2027, 12:00 PM";
      assert.deepEqual(pageWhen(conference, options), { dateLine: text, whenText: text });
      assert.deepEqual(pageWhen(conference, { ...options, ruleText: "Every year", note: " CST" }), { dateLine: text + " CST", whenText: "Every year · " + text + " CST" });
      assert.equal(pageWhen(camp, { ...options, note: " CDT" }).dateLine, "Monday, June 7, 2027 – Friday, June 11, 2027");
    });

    it("leaves a one-day event's page as it was", () => {
      const options = { locale: "en-US", timeZone: chicago };
      const text = "Sunday, January 3, 2027 · 5:30 – 7:00 PM";
      assert.deepEqual(pageWhen(evening, options), { dateLine: text, whenText: text });
      assert.deepEqual(pageWhen(evening, { ...options, ruleText: "Every week", note: " CST" }), { dateLine: text + " CST", whenText: "Every week, 5:30 – 7:00 PM CST" });
      assert.deepEqual(pageWhen(fast, options), { dateLine: "Monday, June 14, 2027", whenText: "Monday, June 14, 2027" });
      assert.equal(pageWhen(fast, { ...options, ruleText: "Every year" }).whenText, "Every year");
    });

    it("prints the time on the church's clock", () => {
      assert.equal(timeRange(at("2026-12-25T01:00:00Z"), at("2026-12-25T02:00:00Z"), "en-US", chicago), "7:00 – 8:00 PM");
    });
  });
}
