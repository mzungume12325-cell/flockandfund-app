import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ageOf, checkinName, dotLine, givenInYear, householdLine, letterSections, placementLine, reachWays, searchPeople, visitsSince } from "../../src/app/[sdSlug]/mobile/helpers/memberMe.ts";

const people = { one: "1 person", many: "{} people" };
const now = new Date(2026, 11, 14, 10, 0);

describe("check in", () => {
  it("works out an age in full years", () => {
    assert.equal(ageOf("2018-03-12T04:00:00.000Z", now), 8);
    assert.equal(ageOf("2018-12-14T00:00:00.000Z", now), 8);
    assert.equal(ageOf("2018-12-15T00:00:00.000Z", now), 7);
    assert.equal(ageOf(null, now), null);
    assert.equal(ageOf("not a date", now), null);
    assert.equal(ageOf("2030-01-01T00:00:00.000Z", now), null);
  });

  it("gives children their age and leaves adults as their name", () => {
    assert.equal(checkinName({ name: { display: "Emma User" }, birthDate: "2018-03-12T04:00:00.000Z" }, "{name}, age {age}", now), "Emma User, age 8");
    assert.equal(checkinName({ name: { display: "Demo User" }, birthDate: "1990-01-01T05:00:00.000Z" }, "{name}, age {age}", now), "Demo User");
    assert.equal(checkinName({ name: { first: "Jane", last: "User" } }, "{name}, age {age}", now), "Jane User");
    assert.equal(checkinName({ name: {}, birthDate: "2018-03-12T04:00:00.000Z" }, "{name}, age {age}", now), "");
  });

  it("says where someone is going, with the time only when there is more than one", () => {
    assert.equal(placementLine([{ group: "Nursery", time: "10:30 AM" }], false), "Nursery");
    assert.equal(placementLine([{ group: "Nursery", time: "9:00 AM" }, { group: "Kids", time: "10:30 AM" }], true), "Nursery · 9:00 AM, Kids · 10:30 AM");
    assert.equal(placementLine([{ group: "Nursery" }], true), "Nursery");
    assert.equal(placementLine([], true), "");
  });

  it("joins the known parts of a line", () => {
    assert.equal(dotLine(["Main Campus", "", null, " 10:30 AM "]), "Main Campus · 10:30 AM");
    assert.equal(dotLine([undefined, false]), "");
  });
});

describe("me", () => {
  it("names the household and counts it", () => {
    assert.equal(householdLine("Gonzalez", 3, "{} household", people), "Gonzalez household · 3 people");
    assert.equal(householdLine("Gonzalez", 1, "{} household", people), "Gonzalez household · 1 person");
    assert.equal(householdLine("", 2, "{} household", people), "2 people");
    assert.equal(householdLine("Gonzalez", 0, "{} household", people), "Gonzalez household");
  });

  it("adds up this year's gifts, and gives no total across currencies", () => {
    const gifts = [
      { donationDate: "2026-02-01T12:00:00.000Z", amount: 100, currency: "usd" },
      { donationDate: "2026-03-01T12:00:00.000Z", amount: 50, fund: { amount: 40 } },
      { donationDate: "2025-03-01T12:00:00.000Z", amount: 999 },
      { amount: 5 }
    ];
    assert.deepEqual(givenInYear(gifts, 2026), { year: 2026, count: 2, total: 140, currency: "usd" });
    assert.deepEqual(givenInYear([...gifts, { donationDate: "2026-04-01T12:00:00.000Z", amount: 10, currency: "EUR" }], 2026), { year: 2026, count: 3, total: null, currency: "usd" });
    assert.deepEqual(givenInYear([], 2026), { year: 2026, count: 0, total: null, currency: "usd" });
  });

  it("counts visits in the last 90 days", () => {
    const visits = [{ visitDate: "2026-12-07T00:00:00.000Z" }, { visitDate: "2026-10-01T00:00:00.000Z" }, { visitDate: "2026-06-01T00:00:00.000Z" }, {}];
    assert.equal(visitsSince(visits, 90, now), 2);
  });
});

describe("directory", () => {
  const list = [
    { id: "1", name: { first: "Maria", last: "Gonzalez", display: "Maria Gonzalez" } },
    { id: "2", name: { first: "Luis", last: "Gonzalez", display: "Luis Gonzalez" } },
    { id: "3", name: { first: "Ana", last: "Park", display: "Ana Park" } },
    { id: "4", name: { display: "Anthony Bell" } },
    { id: "5", name: { first: "Åsa", last: "Öberg", display: "Åsa Öberg" } },
    { id: "6", name: {} }
  ];

  it("finds people by any part of the name, whatever the case", () => {
    assert.deepEqual(searchPeople(list, "  gonz ").map((p) => p.id), ["1", "2"]);
    assert.deepEqual(searchPeople(list, "ANA").map((p) => p.id), ["3"]);
    assert.equal(searchPeople(list, "").length, 6);
    assert.deepEqual(searchPeople(list, "zzz"), []);
  });

  it("files people under the first letter of the last name, A to Z, the rest last", () => {
    const sections = letterSections(list, "#");
    assert.deepEqual(sections.map((s) => s.title), ["B", "G", "P", "#"]);
    assert.deepEqual(sections[1].people.map((p) => p.id), ["2", "1"]);
    assert.deepEqual(sections[3].people.map((p) => p.id), ["6", "5"]);
    assert.deepEqual(letterSections([], "#"), []);
  });

  it("offers only the ways to reach someone that exist", () => {
    const full = { id: "9", contactInfo: { mobilePhone: "555-1", homePhone: "555-2", email: "a@example.com" } };
    assert.deepEqual(reachWays(full, false), { message: true, call: "tel:555-1", text: "sms:555-1", email: "mailto:a@example.com" });
    assert.deepEqual(reachWays({ id: "9", contactInfo: { homePhone: "555-2" } }, false), { message: true, call: "tel:555-2", text: "", email: "" });
    assert.deepEqual(reachWays({ id: "9", allowDirectMessages: false, contactInfo: {} }, false), { message: false, call: "", text: "", email: "" });
    assert.deepEqual(reachWays({ id: "9" }, false), { message: true, call: "", text: "", email: "" });
  });

  it("offers nothing for someone who asked not to be listed, or on your own page", () => {
    const full = { id: "9", contactInfo: { mobilePhone: "555-1", email: "a@example.com" } };
    const none = { message: false, call: "", text: "", email: "" };
    assert.deepEqual(reachWays({ ...full, optedOut: true }, false), none);
    assert.deepEqual(reachWays(full, true), none);
    assert.deepEqual(reachWays(null, false), none);
  });
});
