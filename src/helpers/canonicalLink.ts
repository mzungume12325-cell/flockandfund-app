// Flock & Fund: same value as helpers/siteDomain.ts (inlined so node --test can load this file on its own).
const SITE_DOMAIN = (process.env.NEXT_PUBLIC_SITE_DOMAIN || "b1.church").toLowerCase();

// Hosts that serve B1App but are not a church's public address (staging/demo tenants are noindexed separately by the caller): canonicals there would point search engines at the wrong site.
const NON_CHURCH_HOSTS = ["localhost", SITE_DOMAIN];
const NON_CHURCH_SUFFIXES = [".vercel.app", ".up.railway.app", ".localhost"];
// Mirrors the robots.txt disallow list plus the generated files, which are not pages.
const SKIPPED_PATHS = [/^\/mobile(\/|$)/, /^\/login\/?$/, /^\/logout\/?$/, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/manifest\.webmanifest$/];

// "/About" and "/about" are the same church page. Only one-part addresses: ids in /events/, /sermons/ and the like keep their letters.
export const canonicalPath = (pathname: string) => (/^\/[A-Za-z0-9._~-]+\/?$/.test(pathname) ? pathname.toLowerCase() : pathname);

// A Link response header (RFC 8288), set in middleware: the host is known there for subdomains and custom domains alike,
// and reading it in generateMetadata would force every page to render dynamically.
export function canonicalLink(hostHeader: string | null | undefined, proto: string, pathname: string): string | null {
  const host = (hostHeader || "").split(",")[0].trim().toLowerCase();
  const hostname = host.split(":")[0];
  if (!hostname || NON_CHURCH_HOSTS.includes(hostname) || NON_CHURCH_SUFFIXES.some((s) => hostname.endsWith(s))) return null;
  if (SKIPPED_PATHS.some((re) => re.test(pathname))) return null;
  return "<" + proto + "://" + host + canonicalPath(pathname) + ">; rel=\"canonical\"";
}

// A spoofed claim can then only name the church's own domain: the request host's subdomain must be the one the claimed domain maps to.
export function ownsSubdomain(requestHost: string, claimedSite: string | null): boolean {
  return !!claimedSite && requestHost.endsWith("." + SITE_DOMAIN) && claimedSite.split(".")[0] === requestHost.split(".")[0];
}
