import React from "react";
import { EventHelper } from "@churchapps/helpers";
import type { EventInterface, ChurchInterface } from "@churchapps/helpers";
import { churchZone } from "@/helpers/churchZone";
import { eventPageId, nextOccurrence, type Occurrence } from "@/helpers/EventOccurrences";
import { absoluteUrl, publicOrigin } from "@/helpers/siteOrigin";
import { eventDates } from "@/helpers/structuredData";

const churchPlace = (church: ChurchInterface) => {
  const place: Record<string, unknown> = { "@type": "Place", name: church.name };
  if (church.address1) {
    place.address = {
      "@type": "PostalAddress",
      streetAddress: church.address2 ? church.address1 + ", " + church.address2 : church.address1,
      addressLocality: church.city,
      addressRegion: church.state,
      postalCode: church.zip,
      addressCountry: church.country
    };
  }
  return place;
};

// An event's own free-text location ("City Park, shelter 3") is where it happens, not the church building.
const eventPlace = (event: EventInterface & { location?: string }, churchPlace: Record<string, unknown>) => {
  const location = event.location?.trim();
  return location ? { "@type": "Place", name: location, address: location } : churchPlace;
};

// Only on the event's own page (search engines want one event per page): its next occurrence (or its start date once it has passed).
export async function EventPageJsonLd({ church, event, sdSlug }: { church: ChurchInterface; event: EventInterface & { photoUrl?: string }; sdSlug: string }) {
  try {
    if (!church?.id || !event?.start) return null;
    const timeZone = churchZone(church);
    if (event.recurrenceRule && !timeZone) return null;
    await EventHelper.ensureInitialized();
    const start = new Date(event.start);
    const occurrence = nextOccurrence(event, timeZone)
      || { event, start, end: event.end ? new Date(event.end) : start };
    if (isNaN(occurrence.start.getTime())) return null;
    const dates = eventDates(occurrence, timeZone);
    if (!dates) return null;
    const data = eventData(occurrence, dates, church, churchPlace(church));
    data.url = publicOrigin(sdSlug) + "/events/" + encodeURIComponent(eventPageId(event));
    const image = absoluteUrl(event.photoUrl, sdSlug);
    if (image) data.image = image;
    return jsonLdScript(data);
  } catch {
    return null;
  }
}

const eventData = (o: Occurrence, dates: { startDate: string; endDate: string }, church: ChurchInterface, place: Record<string, unknown>) => {
  const event: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: o.event.title || church.name,
    ...dates,
    eventStatus: "https://schema.org/EventScheduled",
    location: eventPlace(o.event, place),
    organizer: { "@type": "Organization", name: church.name }
  };
  if (o.event.description) event.description = o.event.description;
  return event;
};

const jsonLdScript = (payload: unknown) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, "\\u003c") }} />;
