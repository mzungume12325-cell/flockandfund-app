import { EventHelper } from "@churchapps/helpers";
import type { EventInterface } from "@churchapps/helpers";
import type { RRule } from "rrule";
import { fromWall, toWall } from "./churchZone";
import { wholeDayUntil } from "./recurrenceRule";

export interface Occurrence { event: EventInterface; start: Date; end: Date; }

// The series' rule in clock-on-the-wall time: the church's when timeZone is given, else this device's.
export const seriesRule = (event: EventInterface, timeZone?: string): RRule => {
  const rule: RRule = EventHelper.getFullRRule(event);
  // EventHelper loads the rrule package when it is needed, so its class is taken from the rule instead of imported here.
  const Rule = rule.constructor as typeof RRule;
  return new Rule({ ...rule.origOptions, dtstart: toWall(new Date(event.start!), timeZone), until: wholeDayUntil(rule.origOptions.until) });
};

// Expands recurring events into concrete dates that have not ended by `now` and start by windowEnd; call EventHelper.ensureInitialized() first.
// On the server always pass the church's timeZone: its own clock is UTC, which puts an evening event on the wrong day.
export const buildOccurrences = (events: EventInterface[], now: Date, windowEnd: Date, perEvent = 5, timeZone?: string): Occurrence[] => {
  const dayKey = (d: Date) => toWall(d, timeZone).toISOString().slice(0, 10);
  const result: Occurrence[] = [];
  for (const event of events) {
    if (!event.start) continue;
    const baseStart = new Date(event.start);
    if (isNaN(baseStart.getTime())) continue;
    const baseEnd = event.end ? new Date(event.end) : new Date(baseStart.getTime() + 60 * 60 * 1000);
    const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());

    if (event.recurrenceRule) {
      let dates: Date[] = [];
      try {
        dates = seriesRule(event, timeZone)
          .between(toWall(new Date(now.getTime() - durationMs), timeZone), toWall(windowEnd, timeZone), true)
          .map((d) => fromWall(d, timeZone))
          .filter((d) => d.getTime() + durationMs >= now.getTime() && d <= windowEnd);
      } catch { dates = []; }
      const excluded = new Set((event.exceptionDates || []).map((d) => new Date(d)).filter((d) => !isNaN(d.getTime())).map(dayKey));
      for (const d of dates.filter((d) => !excluded.has(dayKey(d))).slice(0, perEvent)) {
        result.push({ event, start: d, end: new Date(d.getTime() + durationMs) });
      }
    } else if (baseEnd >= now) {
      result.push({ event, start: baseStart, end: baseEnd });
    }
  }
  return result;
};

/** The event's next date in the coming year, if any. */
export const nextOccurrence = (event: EventInterface, timeZone?: string, now = new Date()): Occurrence | undefined => {
  const windowEnd = new Date(now);
  windowEnd.setFullYear(windowEnd.getFullYear() + 1);
  return buildOccurrences([event], now, windowEnd, 1, timeZone)[0];
};

// Curated-calendar rows carry the source event's id as realEventId.
export const eventPageId = (event: EventInterface & { realEventId?: string }) => event.realEventId || event.id || "";

const sameMeridiem = (a: string, b: string) => a.slice(-2) === b.slice(-2);

// Some browsers put a narrow space before PM and the server a plain one; the two must print the same text.
export const clockTime = (at: Date, locale?: string, timeZone?: string) => at.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone }).replace(/\u202f/g, " ");

export const timeRange = (start: Date, end: Date, locale?: string, timeZone?: string) => {
  const from = clockTime(start, locale, timeZone);
  const to = clockTime(end, locale, timeZone);
  return (sameMeridiem(from, to) ? from.replace(/\s?[AP]M$/i, "") : from) + " – " + to;
};

/** "January 14, 2027, 6:00 PM – January 16, 2027, 12:00 PM" when it ends on another day, no times when it lasts all day; undefined for a one-day event. dayText prints a day in the same timeZone. */
export const bothDays = ({ event, start, end }: Occurrence, dayText: (d: Date) => string, locale?: string, timeZone?: string): string | undefined => {
  // With no end saved, the hour after the start is only a guess: it must not add a day.
  if (!event.end || !(end > start)) return undefined;
  // An all-day event that ends at midnight does not reach into the day that begins there.
  const lastMoment = event.allDay ? new Date(end.getTime() - 1) : end;
  const dayKey = (d: Date) => toWall(d, timeZone).toISOString().slice(0, 10);
  if (dayKey(start) === dayKey(lastMoment)) return undefined;
  if (event.allDay) return dayText(start) + " – " + dayText(lastMoment);
  return dayText(start) + ", " + clockTime(start, locale, timeZone) + " – " + dayText(end) + ", " + clockTime(end, locale, timeZone);
};

/** An event tile's date line, and the zone its month-and-day badge must use to agree with it. Times are on the visitor's clock; an all-day event's days are the church's, when its zone is known. */
export const tileWhen = (o: Occurrence, churchTimeZone?: string, locale?: string): { line: string; badgeZone?: string } => {
  const zone = o.event.allDay ? churchTimeZone : undefined;
  const weekday = (d: Date, timeZone?: string) => d.toLocaleDateString(locale, { weekday: "long", timeZone });
  const day = (d: Date, timeZone?: string) => weekday(d, timeZone) + ", " + d.toLocaleDateString(locale, { month: "short", day: "numeric", timeZone });
  const days = bothDays(o, (d) => day(d, zone), locale, zone);
  if (days) return { line: days, badgeZone: zone };
  return { line: o.event.allDay ? day(o.start) : weekday(o.start) + ", " + timeRange(o.start, o.end, locale) };
};

/** The event page's date line, and the text beside "When", which starts with the repeat rule when there is one. note is the name of the clock (" CST"). */
export const pageWhen = (o: Occurrence, options: { ruleText?: string; locale?: string; timeZone?: string; note?: string } = {}): { dateLine: string; whenText: string } => {
  const { ruleText, locale, timeZone, note = "" } = options;
  const day = (d: Date) => d.toLocaleDateString(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone });
  const days = bothDays(o, day, locale, timeZone);
  if (days) {
    const dateLine = days + (o.event.allDay ? "" : note);
    return { dateLine, whenText: [ruleText, dateLine].filter(Boolean).join(" · ") };
  }
  const times = o.event.allDay ? "" : timeRange(o.start, o.end, locale, timeZone) + note;
  const dateLine = [day(o.start), times].filter(Boolean).join(" · ");
  return { dateLine, whenText: ruleText ? [ruleText, times].filter(Boolean).join(", ") : dateLine };
};

export const firstLine = (markdown?: string) => (markdown || "")
  .split(/\r?\n/).map((l) => l.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#>*_`~]/g, "").trim())
  .find((l) => l.length > 0) || "";
