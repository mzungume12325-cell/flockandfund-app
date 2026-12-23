// Flock & Fund: sermon and event lists load in the visitor's browser, so a reader without scripts (most AI search tools)
// saw none of them. These are the same public lists as plain links in the page the server sends.
import type { EventInterface, SermonInterface } from "@churchapps/helpers";
import { DateHelper, EventHelper } from "@churchapps/helpers";
import type { ElementInterface, PageInterface } from "./interfaces";
import type { ConfigurationInterface } from "./ConfigHelper";
import { getAnswers, walkSections } from "../components/seo/pageElements";
import { churchZone, longDay } from "./churchZone";
import { buildOccurrences, clockTime, eventPageId, firstLine, timeRange } from "./EventOccurrences";
import type { Occurrence } from "./EventOccurrences";
import { clip } from "./pageText";
import { newestSermonsFirst } from "./sermonList";

export interface ListLink { href: string; title: string; when?: string; about?: string }
/** Links by the id of the page element they belong to. */
export type PageLists = Record<string, ListLink[]>;
/** ConfigHelper's fetchCached, handed in so this file loads without Next in unit tests. */
type Fetch = <T>(path: string, apiName: string, tag: string) => Promise<T>;

const MAX_LINKS = 10;
const EVENT_WINDOW_DAYS = 180;

const regionOf = (config: ConfigurationInterface) => (config.appearance as { region?: string } | undefined)?.region;
const countOf = (value: unknown) => Math.min(25, Math.max(1, parseInt(String(value ?? ""), 10) || MAX_LINKS));

export const sermonLinks = (sermons: unknown, options: { playlistId?: string; count?: number; region?: string; zone?: string } = {}): ListLink[] =>
  newestSermonsFirst(sermons)
    // A church's lasting live-stream link is kept with its sermons, but it is not one.
    .filter((s) => !s.permanentUrl)
    .filter((s) => !options.playlistId || s.playlistId === options.playlistId)
    .slice(0, options.count || MAX_LINKS)
    .map((s) => ({
      href: "/sermons/" + encodeURIComponent(s.id!),
      title: s.title!,
      when: longDay(s.publishDate, options.region, options.zone) || undefined,
      about: clip(firstLine(s.description)) || undefined
    }));

/** "January 14, 2027 · 6:00 – 7:00 PM", with both days when it ends on another one: "January 14, 2027, 6:00 PM – January 16, 2027, 12:00 PM". */
const eventWhen = ({ event, start, end }: Occurrence, region: string | undefined, zone: string): string => {
  const locale = DateHelper.normalizeLocale(region);
  // An all-day event that ends at midnight does not reach into the day that begins there.
  const lastMoment = event.allDay && end > start ? new Date(end.getTime() - 1) : end;
  const firstDay = longDay(start, region, zone);
  const lastDay = longDay(lastMoment, region, zone);
  if (event.allDay) return firstDay === lastDay ? firstDay : firstDay + " – " + lastDay;
  if (firstDay === lastDay) return firstDay + " · " + timeRange(start, end, locale, zone);
  return firstDay + ", " + clockTime(start, locale, zone) + " – " + lastDay + ", " + clockTime(end, locale, zone);
};

// Call EventHelper.ensureInitialized() first. The title and date only: where a group meets does not belong in a list like this.
export const eventLinks = (events: unknown, now: Date, options: { tag?: string; count?: number; region?: string; zone?: string } = {}): ListLink[] => {
  const tag = (options.tag || "").trim().toLowerCase();
  const list = (Array.isArray(events) ? events as EventInterface[] : [])
    .filter((e) => e?.title && e.visibility === "public" && (!tag || (e.tags || "").split(",").some((t: string) => t.trim().toLowerCase() === tag)));
  const byId = new Map(list.map((e) => [eventPageId(e), e]));
  const windowEnd = new Date(now.getTime() + EVENT_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return buildOccurrences(Array.from(byId.values()), now, windowEnd, 1, options.zone)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, options.count || MAX_LINKS)
    .map((o) => ({
      href: "/events/" + encodeURIComponent(eventPageId(o.event)),
      title: o.event.title!,
      // The server's own clock is UTC: with no church time zone a date could be a day out, so only the link is given.
      when: options.zone ? eventWhen(o, options.region, options.zone) : undefined
    }));
};

const loadSermons = (config: ConfigurationInterface, sdSlug: string, fetchList: Fetch) => fetchList<SermonInterface[]>("/sermons/public/" + config.church.id, "ContentApi", sdSlug);

/** For the built-in /sermons page. */
export const recentSermonLinks = async (config: ConfigurationInterface, sdSlug: string, fetchList: Fetch): Promise<ListLink[]> => {
  try { return sermonLinks(await loadSermons(config, sdSlug, fetchList), { region: regionOf(config), zone: churchZone(config.church) }); } catch { return []; }
};

export const loadPageLists = async (config: ConfigurationInterface, pageData: PageInterface | undefined, sdSlug: string, fetchList: Fetch): Promise<PageLists> => {
  const lists: PageLists = {};
  if (!pageData?.url || pageData.restricted) return lists;
  const elements: ElementInterface[] = [];
  walkSections(pageData.sections, (el) => { if (el.id && (el.elementType === "sermons" || el.elementType === "calendar")) elements.push(el); });
  const region = regionOf(config);
  const zone = churchZone(config.church);
  await Promise.all(elements.map(async (el) => {
    const answers = getAnswers(el);
    try {
      if (el.elementType === "sermons") {
        lists[el.id!] = sermonLinks(await loadSermons(config, sdSlug, fetchList), { playlistId: answers.playlistId as string, count: countOf(answers.itemCount), region, zone });
      } else if (answers.calendarType === "curated" && answers.calendarId) {
        const events = await fetchList<EventInterface[]>("/curatedEvents/public/calendar/" + config.church.id + "/" + answers.calendarId, "ContentApi", sdSlug);
        await EventHelper.ensureInitialized();
        lists[el.id!] = eventLinks(events, new Date(), { tag: answers.tag as string, count: countOf(answers.itemCount), region, zone });
      }
    } catch { /* the element still loads its own list in the browser */ }
  }));
  return lists;
};
