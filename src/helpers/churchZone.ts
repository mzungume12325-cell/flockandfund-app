// The church's clock for pages drawn on the server, which runs in UTC: without it an evening service gets tomorrow's date.
// Without a zone these read the clock of whoever runs them, as plain Date does. Unit tests: tests/unit/churchZone.test.ts.
import { DateHelper } from "@churchapps/helpers";

/** The church's time zone from the church lookup; undefined when it is missing or not a real one. */
export const churchZone = (church: unknown): string | undefined => {
  const zone = (church as { timeZone?: unknown } | null | undefined)?.timeZone;
  if (typeof zone !== "string" || !zone) return undefined;
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); return zone; } catch { return undefined; }
};

const formats = new Map<string, Intl.DateTimeFormat>();
const wallFormat = (zone: string) => {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    formats.set(zone, format);
  }
  return format;
};

/** What the clock on the wall shows at a moment, held in the UTC fields of a Date (the form repeat rules work in). */
export const toWall = (at: Date, zone?: string): Date => {
  if (!zone) return new Date(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes(), at.getSeconds()));
  const p: Record<string, number> = {};
  for (const part of wallFormat(zone).formatToParts(at)) p[part.type] = Number(part.value);
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
};

/** " CST" when this device's clock reads differently from the church's at that moment, else "". Browser only: the server would always differ. */
export const zoneNote = (at: Date, locale: string | undefined, zone?: string): string => {
  if (!zone || isNaN(at.getTime()) || toWall(at, zone).getTime() === toWall(at).getTime()) return "";
  const name = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value;
  return name ? " " + name : "";
};

/** The reverse of toWall. */
export const fromWall = (wall: Date, zone?: string): Date => {
  if (!zone) return new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), wall.getUTCHours(), wall.getUTCMinutes(), wall.getUTCSeconds());
  const offsetAt = (at: number) => toWall(new Date(at), zone).getTime() - at;
  const first = wall.getTime() - offsetAt(wall.getTime());
  const second = wall.getTime() - offsetAt(first);
  // A time the clocks skip in spring moves forward an hour, as Date does.
  return new Date(second + offsetAt(second) === wall.getTime() ? second : Math.max(first, second));
};

/** "2026-12-27T18:00:00-06:00": the moment with the church's own offset; UTC when its zone is unknown. */
export const isoInZone = (at: Date, zone?: string): string => {
  if (!zone) return at.toISOString();
  const wall = toWall(at, zone);
  const minutes = Math.round((wall.getTime() - Math.floor(at.getTime() / 1000) * 1000) / 60000);
  const two = (n: number) => String(n).padStart(2, "0");
  const size = Math.abs(minutes);
  return wall.toISOString().slice(0, 19) + (minutes < 0 ? "-" : "+") + two(Math.floor(size / 60)) + ":" + two(size % 60);
};

/** "December 22, 2026" on the church's clock, in the church's region. */
export const longDay = (value: string | Date | null | undefined, region?: string, zone?: string): string => {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString(DateHelper.normalizeLocale(region), { year: "numeric", month: "long", day: "numeric", timeZone: zone });
};
