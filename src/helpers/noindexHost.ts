// B1App serves church tenants at {slug}.b1.church (prod), {slug}.staging.b1.church, and {slug}.demosite.b1.church.
// Apex staging.b1.church and demo.b1.church are other apps (ChurchApps marketing / B1Admin) and never hit this code.
const NOINDEX_SUFFIXES = [".staging.b1.church", ".demosite.b1.church"];

// Flock & Fund: the live sample church. Its people, events and address are made up, so search must not show it as a real
// church. The whole host, not the name "grace": local and test sites use that too.
const DEMO_HOSTS = ["grace.flockandfund.com"];

const hostName = (hostHeader: string | null | undefined) => (hostHeader || "").split(",")[0].split(":")[0].trim().toLowerCase();

export const isDemoHost = (hostHeader: string | null | undefined) => DEMO_HOSTS.includes(hostName(hostHeader));

export function isNoindexHost(hostHeader: string | null | undefined): boolean {
  const host = hostName(hostHeader);
  return isDemoHost(host) || NOINDEX_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function isNoindexStage(stage = process.env.NEXT_PUBLIC_STAGE || process.env.NEXT_STAGE) {
  return Boolean(stage) && stage !== "prod";
}
