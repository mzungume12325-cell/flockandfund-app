// Days the server sends as midnight UTC (visits, gifts, birth dates), read on a phone in Chicago.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup/unitModules.mjs";

process.env.TZ = "America/Chicago";
const { CheckinHelper } = await import("../../src/helpers/CheckinHelper.ts");
const { attendanceSubtitle } = await import("../../src/app/[sdSlug]/mobile/helpers/myRecords.ts");
const { givenInYear } = await import("../../src/app/[sdSlug]/mobile/helpers/memberMe.ts");
const { ageYears } = await import("../../src/components/registration/useEventRegistration.ts");

describe("stored days in Chicago", () => {
  it("runs in Chicago here", () => assert.equal(new Date(2026, 11, 22).toISOString(), "2026-12-22T06:00:00.000Z"));

  it("lists a Sunday visit as Sunday", () => {
    assert.equal(attendanceSubtitle({ visitDate: "2026-12-20T00:00:00.000Z" }, []), "Dec 20, 2026");
  });

  it("keeps a child checked in all evening and not the next day", () => {
    const wednesday = { visitDate: "2026-12-23T00:00:00.000Z" as unknown as Date };
    assert.equal(CheckinHelper.isVisitToday(wednesday, new Date(2026, 11, 23, 17, 45)), true);
    assert.equal(CheckinHelper.isVisitToday(wednesday, new Date(2026, 11, 23, 18, 5)), true);
    assert.equal(CheckinHelper.isVisitToday(wednesday, new Date(2026, 11, 23, 23, 59)), true);
    assert.equal(CheckinHelper.isVisitToday(wednesday, new Date(2026, 11, 22, 18, 5)), false);
    assert.equal(CheckinHelper.isVisitToday(wednesday, new Date(2026, 11, 24, 0, 1)), false);
    assert.equal(CheckinHelper.isVisitToday({ visitDate: new Date(2026, 11, 23) }, new Date(2026, 11, 23, 18, 5)), true);
    assert.equal(CheckinHelper.isVisitToday({}, new Date(2026, 11, 23)), false);
    assert.equal(CheckinHelper.isVisitToday(null), false);
  });

  it("counts a January 1 gift in its own year", () => {
    const gifts = [{ donationDate: "2027-01-01T00:00:00.000Z", amount: 50 }, { donationDate: "2026-12-31T00:00:00.000Z", amount: 20 }];
    assert.deepEqual([givenInYear(gifts, 2027).total, givenInYear(gifts, 2026).total], [50, 20]);
  });

  it("makes a child five on the birthday, not the day before", () => {
    const born = "2021-12-23T00:00:00.000Z";
    assert.equal(ageYears(born, new Date(2026, 11, 22, 10, 0)), 4);
    assert.equal(ageYears(born, new Date(2026, 11, 23, 0, 5)), 5);
    assert.equal(ageYears(undefined), null);
  });
});
