// Flock & Fund: the wording and sorting behind the member app's Sermons and Notifications screens
// (Figma sermons 55:369, notifications 55:538, list row 52:13).
// No React and no server calls here, so it can be unit-tested (tests/unit/memberSermons.test.ts).

export interface CountWords { one: string; many: string }

const count = (n: number, words: CountWords) => (n === 1 ? words.one : words.many.replace("{}", String(n)));
const toDate = (value?: string | Date | number | null): Date | null => {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? null : d;
};
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "December 6", with the year only when it is not this year. */
export const monthDay = (value: string | Date | number | null | undefined, now = new Date(), locale?: string) => {
  const d = toDate(value);
  if (!d) return "";
  return d.toLocaleDateString(locale, d.getFullYear() === now.getFullYear() ? { month: "long", day: "numeric" } : { month: "long", day: "numeric", year: "numeric" });
};

/** A sermon's length in words: "38 minutes". Under a minute, or unknown, is left out. */
export const minutesLong = (seconds: number | null | undefined, words: CountWords) => {
  if (!seconds || seconds < 30) return "";
  return count(Math.max(1, Math.round(seconds / 60)), words);
};

/** The line under a sermon's title: "November 29 · 41 minutes", and "Audio" when there is nothing to watch. */
export const sermonLine = (sermon: { publishDate?: string | Date | null; duration?: number | null }, opts: { now?: Date; locale?: string; minutes: CountWords; audio?: string | false }) =>
  [monthDay(sermon.publishDate, opts.now, opts.locale), minutesLong(sermon.duration, opts.minutes), opts.audio || ""].filter(Boolean).join(" · ");

export interface ServiceLike { serviceTime?: string | Date | null; earlyStart?: string | null; label?: string | null; sermon?: { title?: string | null; description?: string | null; duration?: number | null } | null }
export interface NextService { start: Date; title: string; description: string; isLive: boolean; soon: boolean }

const earlySeconds = (value?: string | null) => {
  if (!value) return 0;
  const parts = value.split(":");
  if (parts.length < 2) return 0;
  const s = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  return isNaN(s) ? 0 : s;
};

/**
 * The church's live service that is on now, or else the next one to come. A service is live from its early start
 * until its video's length has run (an hour and a half when that is not known). `soon` is within a day.
 */
export const nextService = (services: ServiceLike[] | null | undefined, nowMs: number): NextService | null => {
  let best: { service: ServiceLike; start: Date; end: Date } | null = null;
  for (const s of services || []) {
    const start = toDate(s.serviceTime);
    if (!start) continue;
    const liveStart = new Date(start.getTime() - earlySeconds(s.earlyStart) * 1000);
    const end = new Date(start.getTime() + (s.sermon?.duration || 5400) * 1000);
    if (end.getTime() <= nowMs) continue;
    if (!best || liveStart < best.start) best = { service: s, start: liveStart, end };
  }
  if (!best) return null;
  const wait = best.start.getTime() - nowMs;
  const isLive = wait <= 0 && nowMs <= best.end.getTime();
  return {
    start: best.start,
    title: (best.service.label || best.service.sermon?.title || "").trim(),
    description: (best.service.sermon?.description || "").trim(),
    isLive,
    soon: isLive || wait <= 24 * 60 * 60 * 1000
  };
};

export interface NoticeLike { isNew?: boolean; timeSent?: string | Date | null; contentType?: string | null }

/** New ones first under their own heading, everything else under Earlier; each keeps the order the server gave. */
export const splitNotifications = <T extends NoticeLike>(list: T[] | null | undefined) => ({
  fresh: (list || []).filter((n) => !!n.isNew),
  earlier: (list || []).filter((n) => !n.isNew)
});

export type NoticeKind = "message" | "announcement" | "group" | "serving" | "task" | "event" | "giving" | "checkin" | "form" | "";

/** What a notification is about, from the kind the server filed it under. Unknown kinds say nothing. */
export const notificationKind = (contentType?: string | null): NoticeKind => {
  switch (String(contentType || "").toLowerCase()) {
    case "privatemessage":
    case "message":
    case "senttext": return "message";
    case "groupannouncement": return "announcement";
    case "group":
    case "groupnote":
    case "groupleader": return "group";
    case "plan":
    case "schedule":
    case "assignment": return "serving";
    case "task":
    case "workflowcard": return "task";
    case "event":
    case "eventnote":
    case "eventbooking":
    case "eventrequest": return "event";
    case "donation":
    case "donations": return "giving";
    case "attendance":
    case "checkin": return "checkin";
    case "form":
    case "formsubmission": return "form";
    default: return "";
  }
};

export interface WhenWords { now: string; minutes: CountWords; hours: CountWords; yesterday: string }

/** When it came: "Just now", "5 minutes ago", "2 hours ago" today, "Yesterday", then the day ("December 6"). */
export const notificationWhen = (value: string | Date | null | undefined, words: WhenWords, now = new Date(), locale?: string) => {
  const d = toDate(value);
  if (!d) return "";
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (minutes < 1 && minutes > -60) return words.now;
  if (sameDay(d, now) && minutes > 0) return minutes < 60 ? count(minutes, words.minutes) : count(Math.floor(minutes / 60), words.hours);
  if (sameDay(d, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return words.yesterday;
  return monthDay(d, now, locale);
};

/** The quiet line under a notification: "Announcement · 2 hours ago". */
export const notificationLine = (kindWord: string | null | undefined, when: string) => [(kindWord || "").trim(), when].filter(Boolean).join(" · ");
