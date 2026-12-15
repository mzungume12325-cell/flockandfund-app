import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCornerstonePreview, cleanFacebookUrl, cleanYoutubeUrl, cornerstoneFooter, cornerstonePages, cornerstonePreviewQuery, fillCornerstone, pruneCornerstone } from "../../src/templates/cornerstone.ts";

// Flock & Fund: the Cornerstone website template (source: templates/site/cornerstone.ts in the main repo).

describe("Cornerstone links", () => {
  it("accepts Facebook pages and refuses other sites", () => {
    assert.equal(cleanFacebookUrl("facebook.com/gracechurch"), "https://www.facebook.com/gracechurch");
    assert.equal(cleanFacebookUrl("http://m.facebook.com/gracechurch/"), "https://www.facebook.com/gracechurch");
    assert.equal(cleanFacebookUrl("https://www.facebook.com/profile.php?id=123"), "https://www.facebook.com/profile.php?id=123");
    assert.equal(cleanFacebookUrl("instagram.com/grace"), "");
    assert.equal(cleanFacebookUrl("https://facebook.com.evil.example/x"), "");
    assert.equal(cleanFacebookUrl("javascript:alert(1)"), "");
    assert.equal(cleanFacebookUrl(""), "");
  });
  it("turns handles, ids and links into a channel link", () => {
    assert.equal(cleanYoutubeUrl("@GraceChurch"), "https://www.youtube.com/@GraceChurch");
    assert.equal(cleanYoutubeUrl("youtube.com/@GraceChurch/"), "https://www.youtube.com/@GraceChurch");
    assert.equal(cleanYoutubeUrl("UC1234567890123456789012"), "https://www.youtube.com/channel/UC1234567890123456789012");
    assert.equal(cleanYoutubeUrl("https://www.youtube.com/watch?v=abc"), "");
    assert.equal(cleanYoutubeUrl("not a channel"), "");
  });
});

describe("Cornerstone pages", () => {
  it("has eight menu pages, seven of them made by the template", () => {
    assert.equal(cornerstonePages.length, 8);
    assert.deepEqual(cornerstonePages.filter((p) => p.sections).map((p) => p.url), ["/", "/about", "/visit", "/ministries", "/events", "/give", "/contact"]);
  });
  it("fills in the church and escapes what it puts in", () => {
    const filled = JSON.stringify(fillCornerstone(cornerstonePages, { churchName: "St. <Mark> & Co", city: "Sparta" }));
    assert.ok(filled.includes("St. &lt;Mark&gt; &amp; Co"));
    assert.ok(!/\{(churchName|city|address|phone|email|year|photos|addressQuery|facebook|facebookQuery|youtube)\}/.test(filled));
    assert.ok(filled.includes("/templates/cornerstone/building.jpg"));
  });
  it("swaps the Facebook feed for a photo when there is no page, keeps it when there is", () => {
    const home = cornerstonePages[0].sections!;
    const without = JSON.stringify(fillCornerstone(pruneCornerstone(home, {}), {}));
    assert.ok(!without.includes("plugins/page.php") && !without.includes("ffcRequires") && !without.includes("ffcFallback"));
    assert.ok(without.includes("worship.jpg"));
    const facts = { facebook: "facebook.com/gracechurch" };
    const withFb = JSON.stringify(fillCornerstone(pruneCornerstone(home, facts), facts));
    assert.ok(withFb.includes("plugins/page.php?href=https%3A%2F%2Fwww.facebook.com%2Fgracechurch"));
    assert.ok(!withFb.includes("ffcFallback"));
  });
  it("leaves empty social icons empty, so the block hides them", () => {
    const footer = JSON.stringify(fillCornerstone(pruneCornerstone(cornerstoneFooter, {}), {}));
    assert.ok(footer.includes('"facebook":""') && footer.includes('"youtube":""'));
  });
});

describe("Cornerstone preview", () => {
  it("keeps links inside the preview and carries the social links", () => {
    const facts = { churchName: "Grace", facebook: "facebook.com/grace", youtube: "@grace" };
    const p = buildCornerstonePreview("home", facts)!;
    const q = cornerstonePreviewQuery(facts);
    assert.equal(q, "?facebook=https%3A%2F%2Fwww.facebook.com%2Fgrace&youtube=https%3A%2F%2Fwww.youtube.com%2F%40grace");
    assert.equal(p.nav[2].url, "/site-preview/cornerstone/visit" + q);
    const json = JSON.stringify(p.sections);
    assert.ok(json.includes('"buttonLinkUrl":"/site-preview/cornerstone/visit' + q));
  });
  it("gives every block an id, the Facebook stand-in too", () => {
    const p = buildCornerstonePreview(undefined, {})!;
    const ids: string[] = [];
    const walk = (x: { id?: string; elements?: unknown[] }) => { if (x.id) ids.push(x.id); (x.elements as typeof x[] | undefined)?.forEach(walk); };
    p.sections.forEach(walk);
    assert.equal(new Set(ids).size, ids.length, "duplicate ids");
    assert.ok(JSON.stringify(p.sections).includes("ffc-fbplaceholder"));
    const count = (x: { elements?: unknown[] }): number => 1 + ((x.elements as typeof x[] | undefined) || []).reduce((n, c) => n + count(c), 0);
    assert.equal(ids.length, p.sections.reduce((n, s) => n + count(s), 0));
  });
  it("shows a stand-in sermons page and refuses unknown pages", () => {
    assert.ok(JSON.stringify(buildCornerstonePreview("sermons", {})!.sections).includes('"elementType":"sermons"'));
    assert.equal(buildCornerstonePreview("nope", {}), null);
  });
});

describe("Cornerstone motion", async () => {
  const { JSDOM } = await import("jsdom");
  const { startCornerstoneMotion, tagSection } = await import("../../src/templates/cornerstoneMotion.ts");
  const row = (n: number) => `<div><div id="el-x"><style></style><div style="display: flex; flex-wrap: wrap;">${Array.from({ length: n }, (_, i) => `<div class="rowColumn rowColumn-${i}"><div class="ffc-photo"><img></div></div>`).join("")}</div></div></div>`;
  const page = (cls: string, inner: string) => new JSDOM(`<div class="page"><div class="section ${cls}"><div class="MuiContainer-root"><div class="ffc-head">h</div>${inner}</div></div></div>`).window.document;

  it("staggers the cards of a row and slides split columns in from each side", () => {
    const cards = page("ffc-band", row(3));
    tagSection(cards.querySelector(".section")!);
    assert.equal((cards.querySelector(".ffc-head") as HTMLElement).dataset.ffcReveal, "up");
    const cols = [...cards.querySelectorAll<HTMLElement>(".rowColumn")];
    assert.deepEqual(cols.map((c) => c.dataset.ffcReveal), ["rise", "rise", "rise"]);
    assert.deepEqual(cols.map((c) => c.style.getPropertyValue("--ffc-delay")), ["", "90ms", "180ms"]);
    assert.equal(cards.querySelectorAll("[data-ffc-reveal=image]").length, 0);

    const split = page("ffc-split ffc-split-flip", row(2));
    tagSection(split.querySelector(".section")!);
    assert.deepEqual([...split.querySelectorAll<HTMLElement>(".rowColumn")].map((c) => c.dataset.ffcReveal), ["right", "left"]);
    assert.equal(split.querySelectorAll("[data-ffc-reveal=image]").length, 2);
  });

  it("hides nothing when the device asks for less motion", () => {
    const dom = new JSDOM(`<div class="page"><div class="section ffc-band"><div class="MuiContainer-root"><div class="ffc-head">h</div></div></div></div>`);
    const win = dom.window as unknown as Window & typeof globalThis;
    (win as unknown as Record<string, unknown>).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    win.matchMedia = ((q: string) => ({ matches: q.includes("reduce") })) as unknown as typeof win.matchMedia;
    const stop = startCornerstoneMotion(win.document);
    assert.equal(win.document.documentElement.classList.contains("ffc-motion"), false);
    assert.equal(win.document.querySelectorAll("[data-ffc-reveal]").length, 0);
    stop();
  });

  it("clears its marks when stopped, so starting again works (React runs effects twice in development)", () => {
    const dom = new JSDOM(`<div class="page"><div class="section ffc-band"><div class="MuiContainer-root"><div class="ffc-head">h</div></div></div></div>`);
    const win = dom.window as unknown as Window & typeof globalThis;
    (win as unknown as Record<string, unknown>).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    win.matchMedia = (() => ({ matches: false })) as unknown as typeof win.matchMedia;
    win.requestAnimationFrame = ((cb: FrameRequestCallback) => win.setTimeout(() => cb(0), 0)) as typeof win.requestAnimationFrame;
    win.cancelAnimationFrame = ((id: number) => win.clearTimeout(id)) as typeof win.cancelAnimationFrame;
    const stop = startCornerstoneMotion(win.document);
    assert.equal(win.document.documentElement.classList.contains("ffc-motion"), true);
    assert.ok(win.document.querySelector(".ffc-progress"));
    stop();
    assert.equal(win.document.querySelectorAll("[data-ffc-reveal], .ffc-in, .ffc-progress").length, 0);
    assert.equal(win.document.documentElement.classList.contains("ffc-motion"), false);
  });
});
