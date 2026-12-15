import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chosenShortcuts, parseHomeLinks, serializeHomeLinks, shownOnHome } from "../../src/app/[sdSlug]/mobile/helpers/homeLinks.ts";

describe("Home links set by the church", () => {
  it("reads the saved setting and ignores anything broken", () => {
    assert.deepEqual(parseHomeLinks("{\"v\":1,\"shortcuts\":[\"A\",\"B\",\"A\"],\"hidden\":[\"C\"]}"), { shortcuts: ["A", "B"], hidden: ["C"] });
    assert.deepEqual(parseHomeLinks({ shortcuts: ["A", 4, ""], hidden: "x" }), { shortcuts: ["A"], hidden: [] });
    assert.equal(parseHomeLinks(undefined), null);
    assert.equal(parseHomeLinks(""), null);
    assert.equal(parseHomeLinks("not json"), null);
    assert.equal(parseHomeLinks("7"), null);
  });

  it("writes at most four shortcuts", () => {
    const text = serializeHomeLinks({ shortcuts: ["A", "B", "C", "D", "E"], hidden: ["F"] });
    assert.deepEqual(JSON.parse(text), { v: 1, shortcuts: ["A", "B", "C", "D"], hidden: ["F"] });
  });

  it("keeps the staff's order and skips links that cannot be a shortcut", () => {
    const links = [{ id: "A" }, { id: "B" }, { id: "C" }, { id: "D" }, { id: "E" }];
    const layout = { shortcuts: ["C", "gone", "A", "E", "B", "D"], hidden: [] };
    assert.deepEqual(chosenShortcuts(layout, links).map((l) => l.id), ["C", "A", "E", "B"]);
    // B is in the bottom bar, so it is not a candidate.
    assert.deepEqual(chosenShortcuts({ shortcuts: ["B", "A"], hidden: [] }, links.filter((l) => l.id !== "B")).map((l) => l.id), ["A"]);
    assert.deepEqual(chosenShortcuts({ shortcuts: [], hidden: [] }, links), []);
  });

  it("leaves hidden links off Home and shows everything when nothing was saved", () => {
    const layout = { shortcuts: [], hidden: ["C"] };
    assert.equal(shownOnHome(layout, "C"), false);
    assert.equal(shownOnHome(layout, "A"), true);
    assert.equal(shownOnHome(null, "C"), true);
    assert.equal(shownOnHome(layout, undefined), true);
  });
});
