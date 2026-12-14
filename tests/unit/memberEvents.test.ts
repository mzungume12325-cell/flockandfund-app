import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dateBlock, endOfWeek, eventTags, filterEvents, groupUpcoming, longDate, placesLeft, sectionMonthName, signedUpNames, signUpState, tagChoices, whenWhere } from "../../src/app/[sdSlug]/mobile/helpers/memberEvents.ts";

// Monday 14 December 2026, mid-morning.
const now = new Date(2026, 11, 14, 10, 0);
const at = (y: number, m: number, d: number, h = 18, min = 0) => ({ date: new Date(y, m, d, h, min) });

describe("events list grouping", () => {
  it("ends the week on the church's first day of the week", () => {
    assert.deepEqual(endOfWeek(now, 0), new Date(2026, 11, 20));
    assert.deepEqual(endOfWeek(now, 1), new Date(2026, 11, 21));
    assert.deepEqual(endOfWeek(new Date(2026, 11, 20, 9), 0), new Date(2026, 11, 27));
  });

  it("puts events under this week, later this month and then each month", () => {
    const items = [at(2027, 0, 14), at(2026, 11, 24), at(2026, 11, 16), at(2026, 11, 19, 9), at(2026, 11, 23), at(2027, 0, 3), at(2027, 3, 14)];
    const sections = groupUpcoming(items, now, 0);
    assert.deepEqual(sections.map((s) => [s.kind, s.items.length]), [["thisWeek", 2], ["laterThisMonth", 2], ["month", 2], ["month", 1]]);
    assert.deepEqual(sections[0].items.map((i) => i.date.getDate()), [16, 19]);
    assert.equal(sectionMonthName(sections[1], now), "December");
    assert.equal(sectionMonthName(sections[2], now), "January 2027");
    assert.equal(sectionMonthName(sections[3], now), "April 2027");
  });

  it("keeps a week that runs into next month together", () => {
    const end = new Date(2026, 11, 29, 10);
    const sections = groupUpcoming([at(2027, 0, 1), at(2027, 0, 9)], end, 0);
    assert.deepEqual(sections.map((s) => [s.kind, s.key]), [["thisWeek", "thisWeek"], ["month", "month-2027-0"]]);
  });

  it("gives nothing for an empty list", () => {
    assert.deepEqual(groupUpcoming([], now), []);
  });
});

describe("event row wording", () => {
  it("writes the date block", () => {
    assert.deepEqual(dateBlock(new Date(2026, 11, 16)), { month: "DEC", day: "16" });
    assert.deepEqual(dateBlock(new Date(2027, 0, 4)), { month: "JAN", day: "4" });
  });

  it("writes day, time and place", () => {
    assert.equal(whenWhere(at(2026, 11, 16, 19), ["Chapel"], "All day"), "Wednesday · 7:00 PM · Chapel");
    assert.equal(whenWhere(at(2026, 11, 20, 18, 30), [undefined, " "], "All day"), "Sunday · 6:30 PM");
    assert.equal(whenWhere({ ...at(2026, 11, 20), allDay: true }, ["Main sanctuary", "Signed up: you"], "All day"), "Sunday · All day · Main sanctuary · Signed up: you");
  });

  it("names the people on a sign-up", () => {
    assert.equal(signedUpNames([{ firstName: "Demo", personId: "P1" }], "P1", "you", "and"), "you");
    assert.equal(signedUpNames([{ firstName: "Demo", personId: "P1" }, { firstName: "Luis" }], "P1", "you", "and"), "you and Luis");
    assert.equal(signedUpNames([{ firstName: "Demo", personId: "P1" }, { firstName: "Luis" }, { firstName: " Ana " }], "P1", "you", "and"), "you, Luis and Ana");
    assert.equal(signedUpNames([], "P1", "you", "and"), "you");
    assert.equal(signedUpNames([{ firstName: "Luis", personId: "P2" }, { firstName: "Ana" }], "P1", "you", "and"), "Luis and Ana");
  });
});

describe("event filters", () => {
  const items = [
    { id: 1, tags: eventTags("Kids, Outreach"), mine: true },
    { id: 2, tags: eventTags("kids"), mine: false },
    { id: 3, tags: eventTags(null), mine: true },
    { id: 4, tags: eventTags("Outreach,,"), mine: false }
  ];

  it("reads the server's comma-separated tags", () => {
    assert.deepEqual(eventTags(" Kids ,Outreach,"), ["Kids", "Outreach"]);
    assert.deepEqual(eventTags(undefined), []);
  });

  it("offers the tags in use, most used first", () => {
    assert.deepEqual(tagChoices(items), ["Kids", "Outreach"]);
    assert.deepEqual(tagChoices(items, 1), ["Kids"]);
    assert.deepEqual(tagChoices([{ tags: [] }]), []);
  });

  it("filters by my groups and by tag", () => {
    assert.deepEqual(filterEvents(items, "all").map((i) => i.id), [1, 2, 3, 4]);
    assert.deepEqual(filterEvents(items, "my-groups").map((i) => i.id), [1, 3]);
    assert.deepEqual(filterEvents(items, "tag:Kids").map((i) => i.id), [1, 2]);
    assert.deepEqual(filterEvents(items, "tag:outreach").map((i) => i.id), [1, 4]);
  });
});

describe("sign-up state", () => {
  const open = { registrationEnabled: true, registrationOpenDate: "2026-12-01T00:00:00Z", registrationCloseDate: "2027-01-22T00:00:00Z", capacity: 50, waitlistEnabled: false };

  it("follows the server's order of checks", () => {
    assert.equal(signUpState({ ...open, registrationEnabled: false }, 0, now), "unavailable");
    assert.equal(signUpState({ ...open, registrationOpenDate: "2026-12-21T05:00:00Z" }, 0, now), "notYet");
    assert.equal(signUpState({ ...open, registrationCloseDate: "2026-12-13T05:00:00Z" }, 0, now), "closed");
    assert.equal(signUpState(open, 49, now), "open");
    assert.equal(signUpState(open, 50, now), "full");
    assert.equal(signUpState({ ...open, waitlistEnabled: true }, 51, now), "waitlist");
    assert.equal(signUpState({ registrationEnabled: true }, 9999, now), "open");
    assert.equal(signUpState({ registrationEnabled: true, capacity: 0, registrationOpenDate: null, registrationCloseDate: "not a date" }, 5, now), "open");
  });

  it("counts the places left", () => {
    assert.equal(placesLeft(open, 12), 38);
    assert.equal(placesLeft(open, 60), 0);
    assert.equal(placesLeft({ registrationEnabled: true }, 3), null);
  });

  it("writes a closing date", () => {
    assert.equal(longDate(new Date(2026, 11, 22), now), "December 22");
    assert.equal(longDate(new Date(2027, 0, 22), now), "January 22, 2027");
  });
});
