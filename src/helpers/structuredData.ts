// Flock & Fund: the facts search engines read about an event or a sermon video. Pure, so it can be unit tested.
import type { ChurchInterface, SermonInterface } from "@churchapps/helpers";
import type { Occurrence } from "./EventOccurrences";
import { isoInZone, toWall } from "./churchZone";
import { getSermonEmbed } from "./sermonEmbed";

const day = (at: Date, zone: string) => toWall(at, zone).toISOString().slice(0, 10);

/** Start and end on the church's clock; only the days for an all-day event, and nothing when the day can't be known. */
export const eventDates = (o: Occurrence, zone?: string): { startDate: string; endDate: string } | null => {
  if (!o.event.allDay) return { startDate: isoInZone(o.start, zone), endDate: isoInZone(o.end, zone) };
  if (!zone) return null;
  const startDate = day(o.start, zone);
  const endDate = day(o.end, zone);
  return { startDate, endDate: endDate < startDate ? startDate : endDate };
};

/** A VideoObject, or null when the sermon lacks what one must have: a name, a picture, a date and a video. */
export const sermonVideo = (church: ChurchInterface, sermon: SermonInterface, thumbnailUrl?: string): Record<string, unknown> | null => {
  const { embedUrl, contentUrl } = getSermonEmbed(sermon);
  const published = sermon.publishDate ? new Date(sermon.publishDate) : null;
  if (!sermon.title || !thumbnailUrl || !published || isNaN(published.getTime()) || (!embedUrl && !contentUrl)) return null;
  const video: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: sermon.title,
    thumbnailUrl,
    uploadDate: published.toISOString(),
    publisher: { "@type": "Organization", name: church.name }
  };
  if (sermon.description) video.description = sermon.description;
  if (embedUrl) video.embedUrl = embedUrl;
  if (contentUrl) video.contentUrl = contentUrl;
  if (typeof sermon.duration === "number" && sermon.duration > 0) video.duration = "PT" + Math.round(sermon.duration) + "S";
  return video;
};
