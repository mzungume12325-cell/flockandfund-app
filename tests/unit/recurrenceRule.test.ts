import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup/unitModules.mjs";

process.env.TZ = "America/Chicago";
const { endsOnWholeDay, weeklyRuleFor, wholeDayUntil } = await import("../../src/helpers/recurrenceRule.ts");
const { EventProcessor } = await import("../../src/app/[sdSlug]/mobile/helpers/eventProcessor.ts");
const { DateHelper, EventHelper } = await import("@churchapps/helpers");

// What the repeat editor hands back for "Ends on" this date.
const editorRule = (until: Date) => EventHelper.getPartialRRuleString({ freq: 2, interval: 1, byweekday: [2], until });
const decemberDays = (recurrenceRule: string) => {
  const study = EventProcessor.updateTime([{ id: "S", start: new Date(2026, 11, 2, 19, 0), end: new Date(2026, 11, 2, 20, 0), recurrenceRule }]);
  return EventProcessor.expandEventsForMonth(study, new Date(2026, 11, 1)).map((e: { start?: Date }) => e.start!.getDate());
};

describe("repeat rules", () => {
  it("runs in Chicago here", () => assert.equal(new Date(2026, 11, 22).toISOString(), "2026-12-22T06:00:00.000Z"));

  it("starts on the event's weekday, not today's", () => {
    assert.equal(weeklyRuleFor(new Date(2026, 11, 23, 19, 0)), "FREQ=WEEKLY;INTERVAL=1;BYDAY=WE");
    assert.equal(weeklyRuleFor(new Date(2026, 11, 27, 10, 0)), "FREQ=WEEKLY;INTERVAL=1;BYDAY=SU");
  });

  it("keeps the last evening of a study that ends on Dec 30", async () => {
    await EventHelper.ensureInitialized();
    const noon = editorRule(DateHelper.toDate("2026-12-30"));
    assert.match(noon, /UNTIL=20261230T180000Z/);
    const saved = endsOnWholeDay(noon);
    assert.match(saved, /UNTIL=20261230T235959Z/);
    assert.deepEqual(decemberDays(saved), [2, 9, 16, 23, 30]);
  });

  it("shows the last evening of a series saved with noon before this", () => {
    assert.deepEqual(decemberDays("FREQ=WEEKLY;INTERVAL=1;BYDAY=WE;UNTIL=20261230T180000Z"), [2, 9, 16, 23, 30]);
  });

  it("reads the end day as the editor shows it", () => {
    // "Ends on" picked at 8 PM on Dec 30, before a date is chosen: the box shows Dec 30.
    assert.equal(endsOnWholeDay("FREQ=WEEKLY;UNTIL=20261231T020014Z"), "FREQ=WEEKLY;UNTIL=20261230T235959Z");
    // The staff group form saved the last second of Dec 30 in Chicago.
    assert.equal(endsOnWholeDay("FREQ=WEEKLY;UNTIL=20261231T055959Z;BYDAY=WE"), "FREQ=WEEKLY;UNTIL=20261230T235959Z;BYDAY=WE");
    assert.equal(endsOnWholeDay("FREQ=WEEKLY;UNTIL=20261230"), "FREQ=WEEKLY;UNTIL=20261230T235959Z");
  });

  it("leaves a finished end and rules without one alone", () => {
    for (const rule of ["", "FREQ=WEEKLY;COUNT=5", "FREQ=WEEKLY;UNTIL=20261230T235959Z"]) assert.equal(endsOnWholeDay(rule), rule);
    const end = new Date("2026-12-30T23:59:59.000Z");
    assert.equal(wholeDayUntil(end), end);
    assert.equal(wholeDayUntil(null), null);
  });
});
