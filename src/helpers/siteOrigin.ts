// Flock & Fund: same value as helpers/siteDomain.ts (inlined so node --test can load this file on its own).
const SITE_DOMAIN = (process.env.NEXT_PUBLIC_SITE_DOMAIN || "b1.church").toLowerCase();

// Derived from env, never next/headers — reading headers would force every page dynamic.
const stage = () => process.env.NEXT_STAGE || process.env.NEXT_PUBLIC_STAGE || "";

export const localeOrigin = () => {
  if (typeof window !== "undefined") return window.location.origin;
  const vercel = process.env.VERCEL_URL?.replace(/^https?:\/\//, "");
  if (vercel) return "https://" + vercel;
  const s = stage();
  if (s === "selfhost") return "http://127.0.0.1:" + (process.env.PORT || "3000");
  if (s === "prod") return SITE_DOMAIN === "b1.church" ? "https://ironwood.b1.church" : "https://app." + SITE_DOMAIN;
  if (s === "staging") return "https://ironwood.staging.b1.church";
  return "http://127.0.0.1:" + (process.env.PORT || "3301");
};

export const publicOrigin = (sdSlug: string) => {
  const s = stage();
  if (s === "selfhost") return (process.env.PUBLIC_URL || "http://localhost").replace(/\/$/, "");
  if (s === "prod") return "https://" + sdSlug + "." + SITE_DOMAIN;
  if (s === "staging") return "https://" + sdSlug + ".staging.b1.church";
  return "http://" + sdSlug + ".localtest.me:" + (process.env.PORT || "3301");
};

/** A saved picture as a full web address: a bare "/images/…" path means nothing outside the church's own site. */
export const absoluteUrl = (url: string | null | undefined, sdSlug: string): string | undefined => {
  const value = url?.trim();
  if (!value) return undefined;
  try {
    const full = new URL(value, publicOrigin(sdSlug) + "/");
    return full.protocol === "http:" || full.protocol === "https:" ? full.href : undefined;
  } catch { return undefined; }
};
