// tools/series-end-day.cjs, on a copy of the shared package's file. The installed package is never written to.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, it } from "node:test";
import { pathToFileURL } from "node:url";

process.env.TZ = "America/Chicago";
const { fixText, patch } = createRequire(import.meta.url)("../../tools/series-end-day.cjs");
// Next to the original, so its own imports still resolve; the name is ours and it is removed again.
const installed = path.resolve("node_modules/@churchapps/helpers/dist/EventHelper.js");
const dir = fs.mkdtempSync(path.resolve("tests/unit/.series-end-"));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

it("shows the last evening of a series saved with a noon end, and leaves this-and-following cuts alone", async () => {
  const copy = path.join(dir, "EventHelper.mjs");
  const absolute = (text: string) => text.replace(/from "(\.[^"]+)"/g, (_m, rel) => `from "${pathToFileURL(path.resolve(path.dirname(installed), rel)).href}"`);
  fs.writeFileSync(copy, absolute(fs.readFileSync(installed, "utf8")));
  assert.equal(patch(copy), true);
  const once = fs.readFileSync(copy, "utf8");
  assert.equal(patch(copy), true);
  assert.equal(fs.readFileSync(copy, "utf8"), once);
  const { EventHelper } = await import(pathToFileURL(copy).href);
  await EventHelper.ensureInitialized();
  const days = (until: string) => EventHelper.getRange({ start: "2026-12-03T01:00:00Z", recurrenceRule: "FREQ=WEEKLY;BYDAY=WE;UNTIL=" + until }, new Date(2026, 11, 1), new Date(2027, 0, 31)).map((d: Date) => d.getDate());
  assert.deepEqual(days("20261216T180000Z"), [2, 9, 16]);
  assert.deepEqual(days("20261215T235959Z"), [2, 9]);
});

it("says so instead of guessing when the package changes", () => assert.equal(fixText("something else"), "something else"));
