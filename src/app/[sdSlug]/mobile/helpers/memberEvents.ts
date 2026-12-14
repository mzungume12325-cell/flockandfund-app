// Flock & Fund: the logic of the member Events list and the event sign-up screen, kept free of React so it can be
// unit tested. Nothing here talks to the server: it only sorts, groups and words what the server already sent.

export interface DatedItem { date: Date }

export type EventSectionKind = "thisWeek" | "laterThisMonth" | "month";
export interface EventSection<T> { kind: EventSectionKind; key: string; month: number; year: number; items: T[] }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The first moment after the week `now` is in. `firstDayOfWeek` is 0 for Sunday, 1 for Monday. */
export const endOfWeek = (now: Date, firstDayOfWeek = 0): Date => {
  const today = startOfDay(now);
  const daysIn = (today.getDay() - firstDayOfWeek + 7) % 7;
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + (7 - daysIn));
};

/** Coming items in date order under "This week", "Later in <this month>" and then one heading a month. */
export const groupUpcoming = <T extends DatedItem>(items: T[], now: Date, firstDayOfWeek = 0): EventSection<T>[] => {
  const weekEnd = endOfWeek(now, firstDayOfWeek).getTime();
  const sections: EventSection<T>[] = [];
  const sorted = [...items].sort((a, b) => a.date.getTime() - b.date.getTime());
  for (const item of sorted) {
    const d = item.date;
    let kind: EventSectionKind = "month";
    if (d.getTime() < weekEnd) kind = "thisWeek";
    else if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) kind = "laterThisMonth";
    const key = kind === "month" ? `month-${d.getFullYear()}-${d.getMonth()}` : kind;
    let section = sections.find((s) => s.key === key);
    if (!section) {
      section = { kind, key, month: kind === "thisWeek" ? now.getMonth() : d.getMonth(), year: kind === "thisWeek" ? now.getFullYear() : d.getFullYear(), items: [] };
      sections.push(section);
    }
    section.items.push(item);
  }
  return sections;
};

/** The month name a section heading needs, with the year only when it is not this year. */
export const sectionMonthName = (section: { month: number; year: number }, now: Date, locale = "en-US"): string => {
  const d = new Date(section.year, section.month, 1);
  return d.toLocaleDateString(locale, section.year === now.getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
};

/** The small date block on an event row: DEC over 16. */
export const dateBlock = (date: Date, locale = "en-US"): { month: string; day: string } => ({
  month: date.toLocaleDateString(locale, { month: "short" }).replace(/\.$/, "").toUpperCase(),
  day: String(date.getDate())
});

/** "Wednesday · 7:00 PM · Chapel": the day, the time unless it lasts all day, then anything else worth a word. */
export const whenWhere = (item: { date: Date; allDay?: boolean }, extras: (string | undefined | null)[], allDayLabel: string, locale = "en-US"): string => {
  const day = item.date.toLocaleDateString(locale, { weekday: "long" });
  const time = item.allDay ? allDayLabel : item.date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  return [day, time, ...extras].map((s) => (s || "").trim()).filter(Boolean).join(" · ");
};

/** The tags an event carries, from the server's comma-separated text. */
export const eventTags = (tags?: string | null): string[] => (tags || "").split(",").map((t) => t.trim()).filter(Boolean);

/** The filter choices worth offering: every tag on the list, most used first, at most `max`. */
export const tagChoices = (items: { tags?: string[] }[], max = 4): string[] => {
  const counts = new Map<string, { label: string; count: number }>();
  for (const item of items) {
    for (const tag of new Set(item.tags || [])) {
      const key = tag.toLowerCase();
      const entry = counts.get(key) || { label: tag, count: 0 };
      entry.count++;
      counts.set(key, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, max).map((e) => e.label);
};

export const ALL_FILTER = "all";
export const MY_GROUPS_FILTER = "my-groups";

/** Keeps the items a filter chip asks for. A tag filter is written "tag:<name>". */
export const filterEvents = <T extends { tags?: string[]; mine?: boolean }>(items: T[], filter: string): T[] => {
  if (filter === MY_GROUPS_FILTER) return items.filter((i) => i.mine);
  if (filter.startsWith("tag:")) {
    const tag = filter.slice(4).toLowerCase();
    return items.filter((i) => (i.tags || []).some((t) => t.toLowerCase() === tag));
  }
  return items;
};

/** "you and Luis", "you, Luis and Ana": first names of the people on a sign-up, the member first as "you". */
export const signedUpNames = (members: { firstName?: string; personId?: string }[], selfPersonId: string | undefined, youLabel: string, andLabel: string): string => {
  const names: string[] = [];
  let self = false;
  for (const m of members || []) {
    if (selfPersonId && m.personId === selfPersonId) self = true;
    else if ((m.firstName || "").trim()) names.push((m.firstName || "").trim());
  }
  const all = self || names.length === 0 ? [youLabel, ...names] : names;
  if (all.length === 1) return all[0];
  return `${all.slice(0, -1).join(", ")} ${andLabel} ${all[all.length - 1]}`;
};

export type SignUpState = "unavailable" | "notYet" | "closed" | "full" | "waitlist" | "open";

export interface SignUpEvent {
  registrationEnabled?: boolean;
  registrationOpenDate?: Date | string | null;
  registrationCloseDate?: Date | string | null;
  capacity?: number | null;
  waitlistEnabled?: boolean;
}

const validDate = (v?: Date | string | null): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

/** Whether an event takes sign-ups right now, in the same order the server checks. */
export const signUpState = (event: SignUpEvent, activeCount: number, now: Date): SignUpState => {
  if (!event.registrationEnabled) return "unavailable";
  const opens = validDate(event.registrationOpenDate);
  if (opens && opens > now) return "notYet";
  const closes = validDate(event.registrationCloseDate);
  if (closes && closes < now) return "closed";
  if (event.capacity && activeCount >= event.capacity) return event.waitlistEnabled ? "waitlist" : "full";
  return "open";
};

/** Places still free, or null when the event has no limit. */
export const placesLeft = (event: SignUpEvent, activeCount: number): number | null => (event.capacity ? Math.max(0, event.capacity - activeCount) : null);

/** A date as "January 22", with the year only when it is not this year. */
export const longDate = (value: Date | string, now: Date, locale = "en-US"): string => {
  const d = new Date(value);
  return d.toLocaleDateString(locale, d.getFullYear() === now.getFullYear() ? { month: "long", day: "numeric" } : { month: "long", day: "numeric", year: "numeric" });
};
