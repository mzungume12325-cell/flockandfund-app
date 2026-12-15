// Flock & Fund: the wording and sorting behind the member app's groups list, group page and group chat
// (Figma groups 55:84, group 55:167, group conversation 77:221, conversation details 77:281).
// No React and no server calls here, so it can be unit-tested (tests/unit/memberGroups.test.ts).

export interface GroupLike {
  id?: string;
  name?: string;
  categoryName?: string;
  memberCount?: number;
  meetingTime?: string;
  meetingLocation?: string;
  joinPolicy?: string;
  archived?: boolean;
}

export interface CountWords { one: string; many: string }

/** "1 person" / "8 people". `many` carries a {} for the number. */
export const peopleCount = (n: number, words: CountWords) => (n === 1 ? words.one : words.many.replace("{}", String(n)));

/** The line under a group's name: when it meets, where, how many people. Unknown parts are left out. */
export const groupLine = (group: GroupLike, words: CountWords, memberCount = group.memberCount) =>
  [group.meetingTime?.trim(), group.meetingLocation?.trim(), memberCount && memberCount > 0 ? peopleCount(memberCount, words) : ""].filter(Boolean).join(" · ");

/** Two letters for a group with no picture: the first and last word that start with a letter ("Elementary (3-5)" is "E"). */
export const groupInitials = (name?: string | null) => {
  const words = (name || "").trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  if (words.length === 0) return (name || "").trim().charAt(0).toUpperCase() || "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
};

export interface LedByWords { one: string; two: string; more: string }

/** "Led by Daniel Ruiz", "Led by Ana and Ben", "Led by Ana and 2 others". Empty when nobody leads. */
export const ledBy = (names: (string | undefined | null)[], words: LedByWords) => {
  const list = names.map((n) => (n || "").trim()).filter(Boolean);
  if (list.length === 0) return "";
  if (list.length === 1) return words.one.replace("{}", list[0]);
  if (list.length === 2) return words.two.replace("{}", list[0]).replace("{}", list[1]);
  return words.more.replace("{}", list[0]).replace("{}", String(list.length - 1));
};

/** Groups a member could still join: everything the church lists that they are not in already, by name. */
export const findableGroups = <T extends GroupLike>(all: T[], mineIds: (string | undefined)[]) => {
  const mine = new Set(mineIds.filter(Boolean));
  return all
    .filter((g) => g.id && !g.archived && !mine.has(g.id))
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
};

/** The filter buttons over "Find a group": the church's own group categories, most used first. One category is no choice. */
export const filterChoices = (groups: GroupLike[], max = 8) => {
  const counts = new Map<string, number>();
  groups.forEach((g) => {
    const c = (g.categoryName || "").trim();
    if (c) counts.set(c, (counts.get(c) || 0) + 1);
  });
  if (counts.size < 2) return [];
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([name]) => name);
};

export const filterGroups = <T extends GroupLike>(groups: T[], choice: string) =>
  (choice ? groups.filter((g) => (g.categoryName || "").trim() === choice) : groups);

/** What a member can do with a group they are not in. A closed group only opens its page. */
export const joinKind = (group: GroupLike): "join" | "ask" | "closed" =>
  (group.joinPolicy === "closed" ? "closed" : group.joinPolicy === "request" ? "ask" : "join");

export interface ChatMessageLike {
  id?: string;
  personId?: string;
  timeSent?: string | Date;
}

export type ChatRow<T> =
  | { kind: "day"; key: string; date: Date }
  | { kind: "message"; key: string; message: T; mine: boolean; showName: boolean };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const toDate = (v?: string | Date) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * The chat as it is drawn: a line with the day whenever the day changes, and the sender's name only on the
 * first of several messages in a row from the same person. Messages come in oldest first.
 */
export const chatRows = <T extends ChatMessageLike>(messages: T[], myPersonId?: string): ChatRow<T>[] => {
  const rows: ChatRow<T>[] = [];
  let lastDay = "";
  let lastPerson: string | undefined;
  messages.forEach((m, i) => {
    const d = toDate(m.timeSent);
    const key = d ? dayKey(d) : lastDay;
    let newDay = false;
    if (d && key !== lastDay) {
      rows.push({ kind: "day", key: `day-${key}`, date: d });
      lastDay = key;
      newDay = true;
    }
    const mine = !!myPersonId && m.personId === myPersonId;
    rows.push({ kind: "message", key: m.id || `m-${i}`, message: m, mine, showName: !mine && (newDay || i === 0 || lastPerson !== m.personId) });
    lastPerson = m.personId;
  });
  return rows;
};

/** "Today", "Yesterday", or "Saturday, December 12" (with the year once it is another year). */
export const dayLabel = (date: Date, now: Date, words: { today: string; yesterday: string }, locale?: string) => {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86400000);
  if (days === 0) return words.today;
  if (days === 1) return words.yesterday;
  return date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
};

/** The time of day beside a message: "9:05 AM". The day is on the line above. */
export const timeLabel = (value: string | Date | undefined, locale?: string) => {
  const d = toDate(value);
  return d ? d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }) : "";
};

/** Leaders first, then everyone by name. */
export const sortPeople = <T extends { leader?: boolean; name: string }>(people: T[]) =>
  [...people].sort((a, b) => Number(!!b.leader) - Number(!!a.leader) || a.name.localeCompare(b.name));

/**
 * Whether a failed request means "this group is not there for you" (the server said not found or not allowed) rather
 * than "could not reach the server". The first is a not-found page; the second is a load error with Try again.
 */
export const isMissingAnswer = (error: unknown): boolean =>
  /not found|\b40[134]\b|unauthori[sz]ed|forbidden|permission|access denied/i.test(String((error as Error)?.message ?? error ?? ""));
