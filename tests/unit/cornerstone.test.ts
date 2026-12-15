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
