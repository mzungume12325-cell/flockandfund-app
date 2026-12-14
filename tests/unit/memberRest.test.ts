import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { balanceDue, clockWords, deleteConfirmed, deleteRefusal, isClock, needsAnswers, quietHoursWords, signUpState, splitSignUps, startedWords } from "../../src/app/[sdSlug]/mobile/helpers/memberRest.ts";

const now = new Date(2026, 11, 14, 10, 0).getTime();
const at = (days: number) => new Date(now + days * 86400000).toISOString();

describe("my sign-ups", () => {
  it("works out the balance to the cent, with missing amounts as nothing", () => {
    assert.equal(balanceDue({ totalAmount: 120, amountPaid: 40 }), 80);
    assert.equal(balanceDue({ totalAmount: "10.10", amountPaid: "10.05" }), 0.05);
    assert.equal(balanceDue({ totalAmount: null, amountPaid: undefined }), 0);
    assert.equal(balanceDue({ totalAmount: "abc", amountPaid: 0 }), 0);
  });

  it("gives each sign-up one state, money owed first", () => {
    assert.equal(signUpState({ status: "registered", totalAmount: 20, amountPaid: 0 }), "balance");
    assert.equal(signUpState({ status: "pending", totalAmount: 20, amountPaid: 20 }), "pending");
    assert.equal(signUpState({ status: "waitlisted", totalAmount: 20, amountPaid: 0 }), "waitlisted");
    assert.equal(signUpState({ status: "cancelled", totalAmount: 20, amountPaid: 0 }), "cancelled");
    assert.equal(signUpState({}), "registered");
  });

  it("asks for answers only when the event has questions and none were given", () => {
    assert.equal(needsAnswers({ event: { formId: "F1" } }), true);
    assert.equal(needsAnswers({ event: { formId: "F1" }, formSubmissionId: "S1" }), false);
    assert.equal(needsAnswers({ event: { formId: "F1" }, status: "cancelled" }), false);
    assert.equal(needsAnswers({ event: {} }), false);
  });

  it("splits coming up from past: soonest first, cancelled last, latest past first, no date counts as coming up", () => {
    const list = [
      { id: "a", event: { start: at(10) } },
      { id: "b", event: { start: at(2) }, status: "cancelled" },
      { id: "c", event: { start: at(5) } },
      { id: "d", event: { start: at(-3) } },
      { id: "e", event: { start: at(-30) } },
      { id: "f", event: null }
    ];
    const { upcoming, past } = splitSignUps(list, now);
    assert.deepEqual(upcoming.map((r) => r.id), ["c", "a", "f", "b"]);
    assert.deepEqual(past.map((r) => r.id), ["d", "e"]);
    assert.deepEqual(splitSignUps(null, now), { upcoming: [], past: [] });
  });
});

describe("notification settings", () => {
  it("writes a 24-hour time the way people read it", () => {
    assert.equal(clockWords("22:00", "en-US"), "10:00 PM");
    assert.equal(clockWords("7:05", "en-US"), "7:05 AM");
    assert.equal(clockWords("later", "en-US"), "later");
    assert.equal(clockWords(null, "en-US"), "");
  });

  it("only takes times the server takes, or nothing", () => {
    assert.equal(isClock("22:00"), true);
    assert.equal(isClock(""), true);
    assert.equal(isClock("7:00"), false);
    assert.equal(isClock("24:00"), false);
  });

  it("says quiet hours in words, or nothing when they are off", () => {
    assert.equal(quietHoursWords("22:00", "07:00", "to", "en-US"), "10:00 PM to 7:00 AM");
    assert.equal(quietHoursWords("22:00", null, "to", "en-US"), "");
    assert.equal(quietHoursWords(null, null, "to", "en-US"), "");
  });
});

describe("delete my account", () => {
  it("wants the word DELETE, forgiving spaces and small letters", () => {
    assert.equal(deleteConfirmed("DELETE"), true);
    assert.equal(deleteConfirmed("  delete "), true);
    assert.equal(deleteConfirmed("DEL"), false);
    assert.equal(deleteConfirmed("delete it"), false);
  });

  it("shows the server's reason, and plain words for anything else", () => {
    const fallback = "We couldn't delete your account.";
    const why = "You are the only Domain Admin for Grace. Make someone else a Domain Admin before deleting your account.";
    assert.equal(deleteRefusal(new Error(why), fallback), why);
    assert.equal(deleteRefusal(new Error("Internal Server Error"), fallback), fallback);
    assert.equal(deleteRefusal(new Error("Bad Request"), fallback), fallback);
    assert.equal(deleteRefusal(new TypeError("Failed to fetch"), fallback), fallback);
    assert.equal(deleteRefusal(new Error("<html><body>502</body></html>"), fallback), fallback);
    assert.equal(deleteRefusal(new Error("{\"x\":1}"), fallback), fallback);
    assert.equal(deleteRefusal(new Error(""), fallback), fallback);
    assert.equal(deleteRefusal(null, fallback), fallback);
  });
});

describe("live service", () => {
  const words = { soon: "Starts soon", now: "Just started", minutes: { one: "Started 1 minute ago", many: "Started {} minutes ago" }, hours: { one: "Started 1 hour ago", many: "Started {} hours ago" } };
  it("says how long the service has been on", () => {
    assert.equal(startedWords(-120000, words), "Starts soon");
    assert.equal(startedWords(20000, words), "Just started");
    assert.equal(startedWords(60000, words), "Started 1 minute ago");
    assert.equal(startedWords(10 * 60000, words), "Started 10 minutes ago");
    assert.equal(startedWords(61 * 60000, words), "Started 1 hour ago");
    assert.equal(startedWords(125 * 60000, words), "Started 2 hours ago");
    assert.equal(startedWords(null, words), "");
  });
});
