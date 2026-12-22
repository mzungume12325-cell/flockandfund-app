// The repeat rule ("FREQ=WEEKLY;INTERVAL=1;…") the event forms save. Event times in it are the clock on the wall labelled
// as UTC (see EventHelper.getFullRRule), so an end date has to use that same clock.
// No imports here, so it can be unit-tested (tests/unit/recurrenceRule.test.ts).

const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** What switching "Repeats" on starts with. Without a weekday the repeat editor fills in today's instead of the event's. */
export const weeklyRuleFor = (start: Date) => `FREQ=WEEKLY;INTERVAL=1;BYDAY=${DAYS[start.getDay()]}`;

/**
 * Makes "ends on" a date include the whole of that day. The repeat editor writes noon, which cut off an evening event's
 * last meeting. The day is the one the editor shows, so it is read on the device's clock. Safe to run again.
 */
export const endsOnWholeDay = (rule: string): string => rule.replace(/UNTIL=(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?/i, (_whole, y, m, d, hh, mm, ss) => {
  const time = `${hh ?? "00"}${mm ?? "00"}${ss ?? "00"}`;
  // Already a whole day, or a plain date.
  if (time === "235959" || time === "000000") return `UNTIL=${y}${m}${d}T235959Z`;
  const shown = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss)));
  return `UNTIL=${shown.getFullYear()}${String(shown.getMonth() + 1).padStart(2, "0")}${String(shown.getDate()).padStart(2, "0")}T235959Z`;
});

/** The end of a saved rule as it was meant: rules saved before endsOnWholeDay stop at noon. The server reads them the same way. */
export const wholeDayUntil = (until: Date | null | undefined): Date | null | undefined => {
  if (!until || until.getUTCSeconds()) return until;
  return new Date(Date.UTC(until.getUTCFullYear(), until.getUTCMonth(), until.getUTCDate(), 23, 59, 59));
};
