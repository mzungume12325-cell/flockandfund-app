import { cache } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { DateHelper, EventHelper, type EventInterface } from "@churchapps/helpers";
import { Theme } from "@/components/Theme";
import { EventPageContent, type EventPageLabels } from "@/components/events/EventPageContent";
import { EventPageJsonLd } from "@/components/seo/EventJsonLd";
import { DefaultPageWrapper } from "@/app/[sdSlug]/(public)/[pageSlug]/components/DefaultPageWrapper";
import { ConfigHelper, EnvironmentHelper } from "@/helpers";
import { churchZone } from "@/helpers/churchZone";
import { firstLine, nextOccurrence } from "@/helpers/EventOccurrences";
import { MetaHelper, NOINDEX } from "@/helpers/MetaHelper";
import { fill, pageTitle, pickDescription } from "@/helpers/pageText";

type PageParams = Promise<{ sdSlug: string; eventId: string }>;
type PublicEvent = EventInterface & { roomNames?: string[]; photoUrl?: string; location?: string };

// With sign-up on, an event that is not on the public calendar still opens for people who were sent its link.
const linkOnly = (event: PublicEvent) => event.visibility !== "public";

export const dynamic = "force-dynamic";

const loadSharedData = cache(async (sdSlug: string, eventId: string) => {
  EnvironmentHelper.init();
  const config = await ConfigHelper.load(sdSlug, "website");
  let event: PublicEvent | null = null;
  try { event = await ApiHelper.getAnonymous("/events/public/" + config.church.id + "/" + eventId, "ContentApi"); } catch { event = null; }
  return { config, event };
});

export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  await EnvironmentHelper.initServerSide();
  const { sdSlug, eventId } = await params;
  const { config, event } = await loadSharedData(sdSlug, eventId);
  if (!event?.id) return MetaHelper.getMetaData(config.church.name, "", undefined, config.appearance);
  const church = config.church.name;
  const description = pickDescription(firstLine(event.description), fill(Locale.label("seo.event"), { event: event.title, church }));
  const metadata = MetaHelper.getMetaData(pageTitle(event.title, church), description, undefined, config.appearance, event.photoUrl);
  if (linkOnly(event)) metadata.robots = NOINDEX;
  return metadata;
}

export default async function EventPage({ params }: { params: PageParams }) {
  await EnvironmentHelper.initServerSide();
  const { sdSlug, eventId } = await params;
  const { config, event } = await loadSharedData(sdSlug, eventId);
  if (!event?.id) return notFound();
  const icsUrl = EnvironmentHelper.Common.ContentApi + "/events/public/" + config.church.id + "/" + event.id + "/ical";
  const labels: EventPageLabels = { allEvents: Locale.label("eventPage.allEvents"), when: Locale.label("eventPage.when"), where: Locale.label("eventPage.where"), register: Locale.label("eventPage.register"), addToCalendar: Locale.label("eventPage.addToCalendar") };

  const timeZone = churchZone(config.church);
  // The next date is worked out here too, so a repeating event's page is not first sent with the series' first date.
  if (event.recurrenceRule) await EventHelper.ensureInitialized();
  const next = event.recurrenceRule && timeZone ? nextOccurrence(event, timeZone) : undefined;
  const locale = DateHelper.normalizeLocale((config.appearance as { region?: string })?.region);

  return (
    <>
      <Theme config={config} />
      {!linkOnly(event) && <EventPageJsonLd church={config.church} event={event} sdSlug={sdSlug} />}
      <DefaultPageWrapper config={config}>
        <EventPageContent event={event} icsUrl={icsUrl} labels={labels} locale={locale} timeZone={timeZone} next={next && { start: next.start.toISOString(), end: next.end.toISOString() }} />
      </DefaultPageWrapper>
    </>
  );
}
