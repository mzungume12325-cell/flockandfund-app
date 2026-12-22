// tools/recurring-start-date.cjs, on copies of the shared package's giving forms. The installed package is never written to.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { DateHelper } from "@churchapps/helpers";

process.env.TZ = "America/Chicago";
const { fixText, patch } = createRequire(import.meta.url)("../../tools/recurring-start-date.cjs");
const installed = path.resolve("node_modules/@churchapps/apphelper/dist/donations");
let dir = "";

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "start-date-"));
  for (const f of fs.readdirSync(installed, { recursive: true }) as string[]) {
    if (!/(DonationInner|MultiGatewayDonationForm)\.js$/.test(f)) continue;
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(installed, f), path.join(dir, f));
  }
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const read = () => (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".js")).sort().map((f) => fs.readFileSync(path.join(dir, f), "utf8"));
const quietly = <T>(run: () => T) => {
  const { warn, log } = console;
  const warnings: string[] = [];
  console.warn = (m: string) => { warnings.push(m); };
  console.log = () => { };
  try { return { result: run(), warnings }; } finally { console.warn = warn; console.log = log; }
};

describe("recurring gift start date patch", () => {
  it("fixes all five forms, and a second run changes nothing", () => {
    const first = quietly(() => patch(dir));
    assert.deepEqual([first.result.failed, first.warnings], [[], []]);
    const once = read();
    assert.equal(once.length, 5);
    for (const text of once) assert.doesNotMatch(text, /new Date\((startDate|value)\)/);
    assert.equal(quietly(() => patch(dir)).result.changed, 0);
    assert.deepEqual(read(), once);
  });

  it("starts on the picked day in Chicago, and at once when that is today", () => {
    const code = fixText("d.billing_cycle_anchor = value ? +new Date(value) : +new Date();");
    const anchor = (value: string) => { const d = { billing_cycle_anchor: 0 }; new Function("d", "value", "DateHelper", code)(d, value, DateHelper); return d.billing_cycle_anchor; };
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1, 0, 1);
    const year = future.getFullYear();
    assert.equal(anchor(`${year}-01-01`), new Date(year, 0, 1, 12).getTime());
    for (const today of [DateHelper.formatHtml5Date(new Date()), new Date().toDateString(), ""]) assert.ok(Math.abs(anchor(today) - Date.now()) < 5000, today);
  });

  it("shows the picked day in the field", () => {
    const code = fixText("return DateHelper.formatHtml5Date(startDate ? new Date(startDate) : new Date())");
    const shown = (startDate: string) => new Function("startDate", "DateHelper", code)(startDate, DateHelper);
    assert.equal(shown("2027-01-01"), "2027-01-01");
    assert.equal(shown("Tue Dec 22 2026"), "2026-12-22");
  });

  it("warns and leaves the file alone when the package has changed shape", () => {
    const file = path.join(dir, "providers/stripe/NonAuthDonationInner.js");
    fs.writeFileSync(file, "donation.billing_cycle_anchor = pickedStart(startDate);");
    const { result, warnings } = quietly(() => patch(dir));
    assert.deepEqual(result.failed, ["providers/stripe/NonAuthDonationInner.js"]);
    assert.match(warnings[0], /changed shape/);
    assert.equal(fs.readFileSync(file, "utf8"), "donation.billing_cycle_anchor = pickedStart(startDate);");
  });
});
