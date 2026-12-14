import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { minutesLong, monthDay, nextService, notificationKind, notificationLine, notificationWhen, sermonLine, splitNotifications } from "../../src/app/[sdSlug]/mobile/helpers/memberSermons.ts";

const minutes = { one: "1 minute", many: "{} minutes" };
const now = new Date(2026, 11, 14, 10, 0);
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min);

describe("sermons", () => {
  it("writes a day with the year only when it is another year", () => {
    assert.equal(monthDay(at(2026, 10, 29), now, "en-US"), "November 29");
    assert.equal(monthDay(at(2025, 10, 29), now, "en-US"), "November 29, 2025");
    assert.equal(monthDay(null, now, "en-US"), "");
    assert.equal(monthDay("not a date", now, "en-US"), "");
  });

  it("says a sermon's length in minutes", () => {
    assert.equal(minutesLong(41 * 60, minutes), "41 minutes");
    assert.equal(minutesLong(60, minutes), "1 minute");
    assert.equal(minutesLong(45, minutes), "1 minute");
    assert.equal(minutesLong(20, minutes), "");
    assert.equal(minutesLong(0, minutes), "");
    assert.equal(minutesLong(undefined, minutes), "");
    assert.equal(minutesLong(2280, minutes), "38 minutes");
  });

  it("joins the parts of a sermon's line that are known", () => {
    assert.equal(sermonLine({ publishDate: at(2026, 10, 29), duration: 2460 }, { now, locale: "en-US", minutes }), "November 29 · 41 minutes");
    assert.equal(sermonLine({ publishDate: at(2026, 10, 29) }, { now, locale: "en-US", minutes, audio: "Audio" }), "November 29 · Audio");
    assert.equal(sermonLine({ duration: 600 }, { now, locale: "en-US", minutes, audio: false }), "10 minutes");
    assert.equal(sermonLine({}, { now, locale: "en-US", minutes }), "");
  });

  it("finds the service that is on now", () => {
    const services = [
      { serviceTime: new Date(now.getTime() - 10 * 60000).toISOString(), label: "Sunday service", sermon: { duration: 3600, description: "Join us" } },
      { serviceTime: new Date(now.getTime() + 7 * 86400000).toISOString(), label: "Next week" }
    ];
    assert.deepEqual(nextService(services, now.getTime()), { start: new Date(now.getTime() - 10 * 60000), title: "Sunday service", description: "Join us", isLive: true, soon: true });
  });

  it("counts the early start as live", () => {
    const live = nextService([{ serviceTime: new Date(now.getTime() + 5 * 60000).toISOString(), earlyStart: "10:00", sermon: { title: "Hope" } }], now.getTime());
    assert.equal(live?.isLive, true);
    assert.equal(live?.title, "Hope");
    const notYet = nextService([{ serviceTime: new Date(now.getTime() + 15 * 60000).toISOString(), earlyStart: "10:00" }], now.getTime());
    assert.equal(notYet?.isLive, false);
    assert.equal(notYet?.soon, true);
    assert.equal(notYet?.title, "");
  });

  it("gives the next service when none is on, and says whether it is within a day", () => {
    const far = nextService([{ serviceTime: new Date(now.getTime() + 6 * 86400000).toISOString(), label: "Sunday" }, { serviceTime: new Date(now.getTime() + 13 * 86400000).toISOString(), label: "Later" }], now.getTime());
    assert.equal(far?.title, "Sunday");
    assert.equal(far?.isLive, false);
    assert.equal(far?.soon, false);
  });

  it("leaves out services that are over, and ones without a time", () => {
    assert.equal(nextService([{ serviceTime: new Date(now.getTime() - 3 * 3600000).toISOString() }, { label: "No time" }, { serviceTime: "nonsense" }], now.getTime()), null);
    assert.equal(nextService([{ serviceTime: new Date(now.getTime() - 3 * 3600000).toISOString(), sermon: { duration: 4 * 3600 } }], now.getTime())?.isLive, true);
    assert.equal(nextService(null, now.getTime()), null);
    assert.equal(nextService([], now.getTime()), null);
  });
});

describe("notifications", () => {
  const words = { now: "Just now", minutes: { one: "1 minute ago", many: "{} minutes ago" }, hours: { one: "1 hour ago", many: "{} hours ago" }, yesterday: "Yesterday" };

  it("puts new ones under New and the rest under Earlier, in the server's order", () => {
    const list = [{ id: "a", isNew: true }, { id: "b", isNew: false }, { id: "c", isNew: true }, { id: "d" }];
    const { fresh, earlier } = splitNotifications(list);
    assert.deepEqual(fresh.map((n) => n.id), ["a", "c"]);
    assert.deepEqual(earlier.map((n) => n.id), ["b", "d"]);
    assert.deepEqual(splitNotifications(null), { fresh: [], earlier: [] });
  });

  it("names what a notification is about", () => {
    assert.equal(notificationKind("groupAnnouncement"), "announcement");
    assert.equal(notificationKind("privateMessage"), "message");
    assert.equal(notificationKind("assignment"), "serving");
    assert.equal(notificationKind("workflowCard"), "task");
    assert.equal(notificationKind("eventRequest"), "event");
    assert.equal(notificationKind("donation"), "giving");
    assert.equal(notificationKind("something new"), "");
    assert.equal(notificationKind(undefined), "");
  });

  it("says when it came in plain words", () => {
    assert.equal(notificationWhen(new Date(now.getTime() - 20000), words, now, "en-US"), "Just now");
    assert.equal(notificationWhen(new Date(now.getTime() - 60000), words, now, "en-US"), "1 minute ago");
    assert.equal(notificationWhen(new Date(now.getTime() - 25 * 60000), words, now, "en-US"), "25 minutes ago");
    assert.equal(notificationWhen(new Date(now.getTime() - 2 * 3600000), words, now, "en-US"), "2 hours ago");
    assert.equal(notificationWhen(at(2026, 11, 13, 23, 30), words, now, "en-US"), "Yesterday");
    assert.equal(notificationWhen(at(2026, 11, 6), words, now, "en-US"), "December 6");
    assert.equal(notificationWhen(at(2025, 11, 6), words, now, "en-US"), "December 6, 2025");
    assert.equal(notificationWhen(null, words, now, "en-US"), "");
    assert.equal(notificationWhen("nonsense", words, now, "en-US"), "");
  });

  it("joins the kind and the time", () => {
    assert.equal(notificationLine("Announcement", "2 hours ago"), "Announcement · 2 hours ago");
    assert.equal(notificationLine("", "Yesterday"), "Yesterday");
    assert.equal(notificationLine("Giving", ""), "Giving");
  });
});
