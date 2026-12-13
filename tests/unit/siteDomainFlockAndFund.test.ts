// Flock & Fund: churches are served at {subdomain}.flockandfund.com when NEXT_PUBLIC_SITE_DOMAIN is set.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SITE_DOMAIN = "flockandfund.com";
process.env.NEXT_PUBLIC_STAGE = "prod";
const { publicOrigin } = await import("../../src/helpers/siteOrigin.ts?ff");
const { canonicalLink, ownsSubdomain } = await import("../../src/helpers/canonicalLink.ts?ff");

test("a church's public address uses the configured domain", () => {
  assert.equal(publicOrigin("grace"), "https://grace.flockandfund.com");
});

test("the bare domain is not a church, a church subdomain is", () => {
  assert.equal(canonicalLink("flockandfund.com", "https", "/"), null);
  assert.equal(canonicalLink("grace.flockandfund.com", "https", "/about"), "<https://grace.flockandfund.com/about>; rel=\"canonical\"");
});

test("a custom domain may only claim its own flockandfund.com subdomain", () => {
  assert.equal(ownsSubdomain("grace.flockandfund.com", "grace.flockandfund.com"), true);
  assert.equal(ownsSubdomain("grace.b1.church", "grace.flockandfund.com"), false);
});
