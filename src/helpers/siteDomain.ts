// Flock & Fund: the domain churches are served under, {subdomain}.<SITE_DOMAIN>. B1's hosted default is b1.church.
// NEXT_PUBLIC_ so the browser bundle and middleware read the same value; set at build time (e.g. flockandfund.com).
export const SITE_DOMAIN = (process.env.NEXT_PUBLIC_SITE_DOMAIN || "b1.church").toLowerCase();
