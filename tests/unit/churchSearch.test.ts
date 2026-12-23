// What search engines and shared links are told about a church's site.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EventHelper } from "@churchapps/helpers";
import "../setup/unitModules.mjs";

process.env.TZ = "UTC";
const { clip, fill, firstParagraph, pageTitle, pickDescription, plainText } = await import("../../src/helpers/pageText.ts");
const { eventDates, sermonVideo } = await import("../../src/helpers/structuredData.ts");
const { eventLinks, loadPageLists, sermonLinks } = await import("../../src/helpers/pageLists.ts");
const { isoInZone } = await import("../../src/helpers/churchZone.ts");
const { absoluteUrl } = await import("../../src/helpers/siteOrigin.ts");
await EventHelper.ensureInitialized();

const chicago = "America/Chicago";
const at = (iso: string) => new Date(iso);
const text = (html: string, extra: object = {}) => ({ elementType: "text", answers: { text: html }, ...extra });

describe("page descriptions", () => {
  it("turns page HTML into plain words", () => {
    assert.equal(plainText("<p>Faith &amp; family,&nbsp;<b>every</b> Sunday.</p><script>x()</script><p>Come&#39;s &unknown; along</p>"), "Faith & family, every Sunday. Come's &unknown; along");
    assert.equal(plainText("Ages 3 < 5 welcome"), "Ages 3 < 5 welcome");
  });

  it("cuts a long text at a word", () => {
    const cut = clip("word ".repeat(60).trim());
    assert.ok(cut.length <= 155, String(cut.length));
    assert.match(cut, /word…$/);
    assert.equal(clip("short"), "short");
  });

  it("takes the first real paragraph, past headings, short lines and buttons", () => {
    const sections = [{ zone: "main", elements: [{ elementType: "row", elements: [text("<h1>Welcome to a very long heading that is not a sentence</h1><p>Join us</p><p><a class='btn btn-primary' href='/x'>Plan your visit with our friendly team today</a></p>")] }, text("<p>We are a small church that loves its town and its people.</p><p>More.</p>")] }];
    assert.equal(firstParagraph(sections), "We are a small church that loves its town and its people.");
  });

  it("never uses the footer or hidden text", () => {
    const long = "<p>This sentence should not be the page's description at all.</p>";
    const none = { desktop: { display: "none" }, mobile: { display: "none" } };
    assert.equal(firstParagraph([{ zone: "siteFooter", elements: [text(long)] }, { zone: "main", styles: none, elements: [text(long)] }, { zone: "main", elements: [text(long, { styles: none })] }]), "");
    assert.equal(firstParagraph(undefined), "");
  });

  it("prefers the church's own words, then the page's, then a plain sentence", () => {
    assert.equal(pickDescription("Our words", "Page words", "Plain"), "Our words");
    assert.equal(pickDescription(undefined, "", "Plain"), "Plain");
    assert.equal(fill("{event} at {church}.", { event: "Picnic $& co", church: "Grace" }), "Picnic $& co at Grace.");
  });

  it("names a page without repeating the church", () => {
    assert.equal(pageTitle("About", "Grace"), "About - Grace");
    assert.equal(pageTitle("Grace", "Grace"), "Grace");
    assert.equal(pageTitle(undefined, "Grace"), "Grace");
  });
});

describe("pictures in shared links", () => {
  it("are full addresses on the church's own site", () => {
    const saved = [process.env.NEXT_STAGE, process.env.NEXT_PUBLIC_STAGE];
    process.env.NEXT_STAGE = "prod";
    try {
      assert.match(absoluteUrl("/images/playlists/a.jpg", "hope") || "", /^https:\/\/hope\.[a-z0-9.]+\/images\/playlists\/a\.jpg$/);
      assert.equal(absoluteUrl("https://cdn.example.com/a.jpg", "hope"), "https://cdn.example.com/a.jpg");
      for (const bad of ["", undefined, "data:image/png;base64,AAAA", "http://["]) assert.equal(absoluteUrl(bad, "hope"), undefined);
    } finally {
      if (saved[0] === undefined) delete process.env.NEXT_STAGE; else process.env.NEXT_STAGE = saved[0];
    }
  });
});

describe("event dates for search", () => {
  const event = { id: "E", title: "Night of prayer" };

  it("carry the church's own offset, summer and winter", () => {
    assert.equal(isoInZone(at("2026-12-28T00:00:00Z"), chicago), "2026-12-27T18:00:00-06:00");
    assert.equal(isoInZone(at("2026-07-06T00:00:00Z"), chicago), "2026-07-05T19:00:00-05:00");
    assert.equal(isoInZone(at("2026-12-28T00:00:00Z"), "Asia/Kolkata"), "2026-12-28T05:30:00+05:30");
    assert.equal(isoInZone(at("2026-12-28T00:00:00.000Z")), "2026-12-28T00:00:00.000Z");
  });

  it("are only days for an all-day event, on the church's calendar", () => {
    const o = { event: { ...event, allDay: true }, start: at("2026-12-27T06:00:00Z"), end: at("2026-12-28T05:59:00Z") };
    assert.deepEqual(eventDates(o, chicago), { startDate: "2026-12-27", endDate: "2026-12-27" });
    assert.equal(eventDates(o, undefined), null, "no church time zone: the day is not known");
  });
});

describe("a sermon video for search", () => {
  const church = { name: "Grace" };
  const sermon = { id: "S", title: "Hope", videoType: "youtube", videoData: "abc", publishDate: at("2026-12-20T16:00:00Z") };

  it("needs a name, a picture, a date and a video", () => {
    assert.equal(sermonVideo(church, sermon, "https://x.org/a.jpg")?.thumbnailUrl, "https://x.org/a.jpg");
    assert.equal(sermonVideo(church, sermon, undefined), null);
    assert.equal(sermonVideo(church, { ...sermon, title: "" }, "https://x.org/a.jpg"), null);
    assert.equal(sermonVideo(church, { ...sermon, publishDate: undefined }, "https://x.org/a.jpg"), null);
    assert.equal(sermonVideo(church, { ...sermon, videoData: "" }, "https://x.org/a.jpg"), null);
  });
});

describe("links in the page the server sends", () => {
  const now = at("2026-12-23T12:00:00Z");
  const events = [
    { id: "c1", realEventId: "E1", title: "Evening service", visibility: "public", groupId: "G", location: "12 Elm Street", start: at("2026-12-28T00:00:00Z"), end: at("2026-12-28T01:00:00Z") },
    { id: "c2", realEventId: "E2", title: "Staff only", visibility: "private", start: at("2026-12-25T00:00:00Z"), end: at("2026-12-25T01:00:00Z") },
    { id: "c3", realEventId: "E3", title: "Last week", visibility: "public", start: at("2026-12-16T00:00:00Z"), end: at("2026-12-16T01:00:00Z") },
    { id: "c4", realEventId: "E4", title: "Youth camp", visibility: "public", tags: "Youth, camp", allDay: true, start: at("2026-12-26T06:00:00Z"), end: at("2026-12-27T05:59:00Z") }
  ];

  it("lists coming public events on the church's day, without the place", () => {
    const links = eventLinks(events, now, { zone: chicago });
    assert.deepEqual(links.map((l) => [l.href, l.title, l.when]), [
      ["/events/E4", "Youth camp", "December 26, 2026"],
      ["/events/E1", "Evening service", "December 27, 2026 · 6:00 – 7:00 PM"]
    ]);
    assert.doesNotMatch(JSON.stringify(links), /Elm Street/);
  });

  it("keeps to the calendar's own tag, and gives no date when the church has no time zone", () => {
    assert.deepEqual(eventLinks(events, now, { tag: "youth" }), [{ href: "/events/E4", title: "Youth camp", when: undefined }]);
  });

  it("gives both days when an event ends on another day", () => {
    const event = (id: string, start: string, end: string, extra: object = {}) => ({ id, title: id, visibility: "public", start, end, ...extra });
    const whens = eventLinks([
      event("Conference", "2027-01-15T00:00:00Z", "2027-01-16T18:00:00Z"),
      event("Watch night", "2027-01-01T04:00:00Z", "2027-01-01T06:30:00Z"),
      // Past midnight in UTC, but one evening for the church.
      event("Evening", "2027-01-03T23:30:00Z", "2027-01-04T01:00:00Z"),
      event("Camp", "2027-06-07T05:00:00Z", "2027-06-12T04:59:00Z", { allDay: true }),
      event("Fast", "2027-06-14T05:00:00Z", "2027-06-15T05:00:00Z", { allDay: true }),
      event("Retreat", "2027-02-06T00:00:00Z", "2027-02-07T18:00:00Z", { recurrenceRule: "FREQ=YEARLY" })
    ], now, { zone: chicago }).map((l) => [l.title, l.when]);
    assert.deepEqual(whens, [
      ["Watch night", "December 31, 2026, 10:00 PM – January 1, 2027, 12:30 AM"],
      ["Evening", "January 3, 2027 · 5:30 – 7:00 PM"],
      ["Conference", "January 14, 2027, 6:00 PM – January 16, 2027, 12:00 PM"],
      ["Retreat", "February 5, 2027, 6:00 PM – February 7, 2027, 12:00 PM"],
      ["Camp", "June 7, 2027 – June 11, 2027"],
      ["Fast", "June 14, 2027"]
    ]);
  });

  it("leaves a church's lasting live-stream link out of the recent sermons", () => {
    const live = { id: "L", title: "Current Live Service", permanentUrl: true };
    const sermon = { id: "A", title: "Hope", permanentUrl: false, publishDate: "2026-12-13T16:00:00Z" };
    assert.deepEqual(sermonLinks([live, sermon], { zone: chicago }).map((l) => l.title), ["Hope"]);
    assert.deepEqual(sermonLinks([live]), []);
  });

  it("lists the newest sermons first, from the element's playlist", () => {
    const sermons = [{ id: "A", title: "Older", playlistId: "P", publishDate: "2026-12-13T16:00:00Z" }, { id: "B", title: "Newer", playlistId: "P", publishDate: "2026-12-21T01:00:00Z", description: "**Hope** for all\nMore" }, { id: "C", title: "Other", playlistId: "Q" }];
    assert.deepEqual(sermonLinks(sermons, { playlistId: "P", zone: chicago }), [
      { href: "/sermons/B", title: "Newer", when: "December 20, 2026", about: "Hope for all" },
      { href: "/sermons/A", title: "Older", when: "December 13, 2026", about: undefined }
    ]);
    assert.deepEqual(sermonLinks({ error: "x" }), []);
  });

  it("asks for nothing on a members-only page, and survives a server error", async () => {
    const config = { church: { id: "C1" }, appearance: {} } as never;
    const sections = [{ elements: [{ id: "el", elementType: "sermons" }] }];
    let asked = 0;
    const fails = async () => { asked++; throw new Error("down"); };
    assert.deepEqual(await loadPageLists(config, { url: "/x", restricted: true, sections }, "hope", fails), {});
    assert.equal(asked, 0);
    assert.deepEqual(await loadPageLists(config, { url: "/x", sections }, "hope", fails), {});
    assert.equal(asked, 1);
  });
});
