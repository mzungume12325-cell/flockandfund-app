import { NextRequest } from "next/server";
import { isDemoHost, isNoindexHost } from "@/helpers/noindexHost";
import { loadPublicSiteHidden } from "@/helpers/publicSiteServer";
import { SITE_DOMAIN } from "@/helpers/siteDomain";

export async function GET(request: NextRequest, context: { params: Promise<{ sdSlug: string }> }) {
  const { sdSlug } = await context.params;
  const host = request.headers.get("x-public-host") || request.headers.get("x-forwarded-host") || request.headers.get("host") || sdSlug + "." + SITE_DOMAIN;
  const hidden = await loadPublicSiteHidden(sdSlug);
  // The sample church stays open to crawlers: a page they may not read never shows them its noindex. No sitemap either.
  if (isDemoHost(host) && !hidden) {
    return new Response("User-agent: *\nAllow: /\nDisallow: /api/sermons/download/\nDisallow: /api/podcast/download\n", { headers: { "Content-Type": "text/plain" } });
  }
  if (isNoindexHost(host) || hidden) {
    return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain", "X-Robots-Tag": "noindex, nofollow" } });
  }
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /mobile/",
    "Disallow: /login",
    "Disallow: /logout",
    // Audio downloads are relayed through this server; a crawler following every sermon's link would pull every file.
    "Disallow: /api/sermons/download/",
    "Disallow: /api/podcast/download",
    "",
    "Sitemap: " + proto + "://" + host + "/sitemap.xml"
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain" } });
}
