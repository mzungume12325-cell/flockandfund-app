// The church's own choice of Home links, saved by staff on the Home links screen of the staff app
// (B1Admin /mobile/home-links) as the public church setting "mobileHomeLinks":
//   {"v":1,"shortcuts":["LNK…","LNK…"],"hidden":["LNK…"]}
// shortcuts: the big buttons at the top of Home, in this order (at most four).
// hidden: links left off Home; they stay in the app under More.
// The order of the list below the shortcuts is the links' own order (their sort), so it needs no setting.
// A church that never saved the screen has no setting, and Home keeps choosing its shortcuts by itself.

export const HOME_LINKS_SETTING = "mobileHomeLinks";
export const MAX_HOME_SHORTCUTS = 4;

export interface HomeLinksLayout {
  shortcuts: string[];
  hidden: string[];
}

const idList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.length > 0) : []);

export const parseHomeLinks = (raw: unknown): HomeLinksLayout | null => {
  if (!raw) return null;
  let data: unknown = raw;
  if (typeof raw === "string") {
    try { data = JSON.parse(raw); } catch { return null; }
  }
  if (!data || typeof data !== "object") return null;
  const d = data as { shortcuts?: unknown; hidden?: unknown };
  return { shortcuts: [...new Set(idList(d.shortcuts))], hidden: [...new Set(idList(d.hidden))] };
};

export const serializeHomeLinks = (layout: HomeLinksLayout): string =>
  JSON.stringify({ v: 1, shortcuts: layout.shortcuts.slice(0, MAX_HOME_SHORTCUTS), hidden: layout.hidden });

// The staff's shortcuts, in their order, from the links that can be one (on screen, not already in the bottom bar).
export const chosenShortcuts = <T extends { id?: string }>(layout: HomeLinksLayout, candidates: T[]): T[] => {
  const picked: T[] = [];
  layout.shortcuts.forEach((id) => {
    const link = candidates.find((c) => c.id === id);
    if (link && !picked.includes(link) && picked.length < MAX_HOME_SHORTCUTS) picked.push(link);
  });
  return picked;
};

export const shownOnHome = (layout: HomeLinksLayout | null, id?: string): boolean => !layout || !id || !layout.hidden.includes(id);
