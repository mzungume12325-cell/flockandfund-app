import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cleanVerseText, getDayOfYear } from "../../src/app/[sdSlug]/mobile/helpers/dailyVerses.ts";

describe("getDayOfYear", () => {
  it("counts calendar days regardless of time of day or DST", () => {
    assert.equal(getDayOfYear(new Date(2026, 0, 1, 0, 30)), 1);
    assert.equal(getDayOfYear(new Date(2026, 2, 9, 0, 30)), 68);
    assert.equal(getDayOfYear(new Date(2026, 11, 31, 23, 59)), 365);
  });
});

describe("cleanVerseText", () => {
  it("drops another numbering printed in brackets before the verse", () => {
    assert.equal(cleanVerseText("(5:1) As for you, Bethlehem Ephrathah"), "As for you, Bethlehem Ephrathah");
    assert.equal(cleanVerseText("  (3:1) After all of this"), "After all of this");
  });
  it("leaves ordinary verses alone", () => {
    assert.equal(cleanVerseText("Be still, and know that I am God."), "Be still, and know that I am God.");
    assert.equal(cleanVerseText("He said (1:2) inside"), "He said (1:2) inside");
  });
});
