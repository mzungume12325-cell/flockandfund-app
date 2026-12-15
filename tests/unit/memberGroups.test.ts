import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chatRows, dayLabel, filterChoices, filterGroups, findableGroups, groupInitials, groupLine, isMissingAnswer, joinKind, ledBy, peopleCount, sortPeople, timeLabel } from "../../src/app/[sdSlug]/mobile/helpers/memberGroups.ts";

const people = { one: "1 person", many: "{} people" };
const led = { one: "Led by {}", two: "Led by {} and {}", more: "Led by {} and {} others" };

describe("group rows", () => {
  it("counts people in plain words", () => {
    assert.equal(peopleCount(1, people), "1 person");
    assert.equal(peopleCount(8, people), "8 people");
  });

  it("says when and where a group meets and how many are in it, leaving out what is unknown", () => {
    assert.equal(groupLine({ meetingTime: "Tuesdays 7:00 PM", meetingLocation: " Room 2 ", memberCount: 14 }, people), "Tuesdays 7:00 PM · Room 2 · 14 people");
    assert.equal(groupLine({ meetingTime: "Sunday 9:00 AM" }, people), "Sunday 9:00 AM");
    assert.equal(groupLine({ meetingLocation: "Sanctuary", memberCount: 0 }, people), "Sanctuary");
    assert.equal(groupLine({ memberCount: 3 }, people, 5), "5 people");
    assert.equal(groupLine({}, people), "");
  });

  it("makes initials from the words that start with a letter", () => {
    assert.equal(groupInitials("Adult Bible Class"), "AC");
    assert.equal(groupInitials("Elementary (3-5)"), "E");
    assert.equal(groupInitials("care & recovery"), "CR");
    assert.equal(groupInitials("Éxodo"), "É");
    assert.equal(groupInitials("3-5"), "3");
    assert.equal(groupInitials(""), "?");
    assert.equal(groupInitials(undefined), "?");
  });

  it("names who leads", () => {
    assert.equal(ledBy([], led), "");
    assert.equal(ledBy(["Daniel Ruiz"], led), "Led by Daniel Ruiz");
    assert.equal(ledBy(["Ana Park", " Ben Long "], led), "Led by Ana Park and Ben Long");
    assert.equal(ledBy(["Ana Park", "Ben Long", "", "Cy Vos"], led), "Led by Ana Park and 2 others");
  });
});

describe("find a group", () => {
  const all = [
    { id: "3", name: "Youth group", categoryName: "Youth", joinPolicy: "request" },
    { id: "1", name: "Worship team", categoryName: "Music" },
    { id: "2", name: "Food pantry team", categoryName: "Serve", joinPolicy: "open" },
    { id: "4", name: "Old choir", categoryName: "Music", archived: true },
    { id: "5", name: "Ushers", categoryName: "Serve", joinPolicy: "closed" },
    { name: "No id" }
  ];

  it("lists what the member is not in yet, by name", () => {
    assert.deepEqual(findableGroups(all, ["1", undefined]).map((g) => g.name), ["Food pantry team", "Ushers", "Youth group"]);
    assert.deepEqual(findableGroups(all, []).map((g) => g.id), ["2", "5", "1", "3"]);
  });

  it("offers the church's own categories as filters, most used first", () => {
    const open = findableGroups(all, ["1"]);
    assert.deepEqual(filterChoices(open), ["Serve", "Youth"]);
    assert.deepEqual(filterChoices([{ categoryName: "Serve" }, { categoryName: "Serve" }]), []);
    assert.deepEqual(filterChoices(open, 1), ["Serve"]);
    assert.deepEqual(filterGroups(open, "Serve").map((g) => g.id), ["2", "5"]);
    assert.equal(filterGroups(open, "").length, 3);
  });

  it("knows whether a group can be joined, asked for, or is closed", () => {
    assert.equal(joinKind({}), "join");
    assert.equal(joinKind({ joinPolicy: "open" }), "join");
    assert.equal(joinKind({ joinPolicy: "request" }), "ask");
    assert.equal(joinKind({ joinPolicy: "closed" }), "closed");
  });
});

describe("group chat", () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

  it("draws a day line when the day changes and names a sender once per run", () => {
    const rows = chatRows([
      { id: "a", personId: "adam", timeSent: at(11, 9) },
      { id: "b", personId: "adam", timeSent: at(11, 9, 5) },
      { id: "c", personId: "nathan", timeSent: at(12, 8) },
      { id: "d", personId: "me", timeSent: at(12, 8, 30) },
      { id: "e", personId: "nathan", timeSent: at(12, 9) },
      { id: "f", personId: "nathan", timeSent: at(13, 9).toISOString() }
    ], "me");
    assert.deepEqual(rows.map((r) => (r.kind === "day" ? "day" : `${r.message.id}${r.mine ? ":mine" : ""}${r.showName ? ":name" : ""}`)), [
      "day", "a:name", "b", "day", "c:name", "d:mine", "e:name", "day", "f:name"
    ]);
    assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
  });

  it("keeps a message with no usable time under the day before it", () => {
    const rows = chatRows([{ id: "a", personId: "x", timeSent: at(11, 9) }, { id: "b", personId: "x" }, { personId: "y", timeSent: "nonsense" }]);
    assert.deepEqual(rows.map((r) => r.kind), ["day", "message", "message", "message"]);
    assert.equal(rows[3].key, "m-2");
    assert.deepEqual(chatRows([]), []);
  });

  it("labels days as Today, Yesterday or the date", () => {
    const now = at(14, 10);
    const words = { today: "Today", yesterday: "Yesterday" };
    assert.equal(dayLabel(at(14, 0, 1), now, words, "en-US"), "Today");
    assert.equal(dayLabel(at(13, 23, 59), now, words, "en-US"), "Yesterday");
    assert.equal(dayLabel(at(12, 12), now, words, "en-US"), "Saturday, December 12");
    assert.equal(dayLabel(new Date(2025, 11, 31, 12), now, words, "en-US"), "Wednesday, December 31, 2025");
  });

  it("shows the time of day", () => {
    assert.match(timeLabel(at(12, 9, 5), "en-US"), /^9:05\sAM$/);
    assert.equal(timeLabel(undefined), "");
    assert.equal(timeLabel("nonsense"), "");
  });

  it("lists leaders first, then by name", () => {
    assert.deepEqual(sortPeople([{ name: "Chris" }, { name: "Nathan", leader: true }, { name: "Adam", leader: true }, { name: "Ben" }]).map((p) => p.name), ["Adam", "Nathan", "Ben", "Chris"]);
  });
});

describe("a group that did not load", () => {
  it("tells a group that is not there from a server that could not be reached", () => {
    assert.equal(isMissingAnswer(new Error("{\"error\":\"Group not found\"}")), true);
    assert.equal(isMissingAnswer(new Error("Unauthorized")), true);
    assert.equal(isMissingAnswer(new Error("Forbidden")), true);
    assert.equal(isMissingAnswer(new Error("Failed to fetch")), false);
    assert.equal(isMissingAnswer(new Error("Internal Server Error")), false);
    assert.equal(isMissingAnswer(new Error("Bad Gateway")), false);
    assert.equal(isMissingAnswer(undefined), false);
  });
});
