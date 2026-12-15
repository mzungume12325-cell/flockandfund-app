import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REPORT_REASONS, blockLabel, canReportMessage, refusedForBlock, refusedForWords, reportBody, withoutBlocked } from "../../src/app/[sdSlug]/mobile/helpers/memberModeration.ts";

describe("Report and Block in the member app", () => {
  it("leaves out messages from people I blocked, keeping ones with no sender", () => {
    const messages = [{ id: "1", personId: "a" }, { id: "2", personId: "b" }, { id: "3" }];
    assert.deepEqual(withoutBlocked(messages, new Set(["b"])).map((m) => m.id), ["1", "3"]);
    assert.deepEqual(withoutBlocked(messages, ["a", "b"]).map((m) => m.id), ["3"]);
    assert.equal(withoutBlocked(messages, new Set()), messages);
  });

  it("only offers Report and Block on someone else's saved message", () => {
    assert.equal(canReportMessage({ id: "m", personId: "them" }, "me"), true);
    assert.equal(canReportMessage({ id: "m", personId: "me" }, "me"), false);
    assert.equal(canReportMessage({ personId: "them" }, "me"), false);
    assert.equal(canReportMessage({ id: "m" }, "me"), false);
  });

  it("sends a reason and a trimmed note, and no note when it is empty", () => {
    assert.deepEqual(reportBody("m1", "spam", "   "), { messageId: "m1", reason: "spam" });
    assert.deepEqual(reportBody("m1", "other", "  again  "), { messageId: "m1", reason: "other", note: "again" });
    assert.equal((reportBody("m1", "other", "x".repeat(900)) as { note: string }).note.length, 500);
    assert.deepEqual([...REPORT_REASONS], ["harassment", "inappropriate", "spam", "other"]);
  });

  it("names the person on the block button when it can", () => {
    assert.equal(blockLabel(" Sam Carter ", "Block {}", "Block"), "Block Sam Carter");
    assert.equal(blockLabel("", "Block {}", "Block"), "Block");
  });

  it("knows a message refused for its words", () => {
    assert.equal(refusedForWords(new Error("{\"error\":\"objectionable\"}")), true);
    assert.equal(refusedForWords(new Error("network")), false);
  });

  it("knows a private message refused because of a block", () => {
    assert.equal(refusedForBlock(new Error("blocked")), true);
    assert.equal(refusedForBlock(new Error("{\"error\":\"blocked\"}")), true);
    assert.equal(refusedForBlock(new Error("ageRestricted")), false);
  });
});
