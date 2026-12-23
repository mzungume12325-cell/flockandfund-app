import { EventRegister } from "@/components/registration/EventRegister";
import { Theme } from "@/components/Theme";
import { DefaultPageWrapper } from "@/app/[sdSlug]/(public)/[pageSlug]/components/DefaultPageWrapper";
import { ConfigHelper, EnvironmentHelper } from "@/helpers";
import { MetaHelper, NOINDEX } from "@/helpers/MetaHelper";
import { fill, pageTitle } from "@/helpers/pageText";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import type { EventInterface } from "@churchapps/helpers";
import { Container, Typography } from "@mui/material";
import { Metadata } from "next";
import { notFound } from "next/navigation";

type PageParams = Promise<{ sdSlug: string; eventId: string }>;

// Search should not lead to a sign-up nobody can use, or to an event that is only shared by its link.
const keepOutOfSearch = (event?: EventInterface | null) => {
  const closes = event?.registrationCloseDate ? new Date(event.registrationCloseDate) : null;
  return !event?.registrationEnabled || event.visibility !== "public" || (!!closes && closes < new Date());
};

export const dynamic = "force-dynamic";

const loadSharedData = async (sdSlug: string, eventId: string) => {
  EnvironmentHelper.init();
  const config = await ConfigHelper.load(sdSlug);
  const event: EventInterface = await ApiHelper.getAnonymous("/events/public/" + config.church.id + "/" + eventId, "ContentApi");
  return { config, event };
};

export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  await EnvironmentHelper.initServerSide();
  const { sdSlug, eventId } = await params;
  const { config, event } = await loadSharedData(sdSlug, eventId);
  const church = config.church.name;
  const title = event?.title ? Locale.label("register.metaRegister") + " - " + event.title : Locale.label("register.metaEventRegistration");
  const description = event?.title ? fill(Locale.label("seo.register"), { event: event.title, church }) : title;
  const metadata = MetaHelper.getMetaData(pageTitle(title, church), description, undefined, config.appearance);
  if (keepOutOfSearch(event)) metadata.robots = NOINDEX;
  return metadata;
}

export default async function RegisterPage({ params }: { params: PageParams }) {
  await EnvironmentHelper.initServerSide();
  const { sdSlug, eventId } = await params;
  const { config, event } = await loadSharedData(sdSlug, eventId);
  if (!event?.id) return notFound();

  return (
    <>
      <Theme config={config} />
      <DefaultPageWrapper config={config}>
        <Container maxWidth="sm" sx={{ paddingTop: 4, paddingBottom: 4 }}>
          {event?.registrationEnabled
            ? <EventRegister churchId={config.church.id || ""} eventId={eventId} event={event} />
            : <Typography variant="h6" component="h1" sx={{ textAlign: "center", color: "text.secondary", paddingTop: 8 }}>
              {Locale.label("register.notAvailable")}
            </Typography>
          }
        </Container>
      </DefaultPageWrapper>
    </>
  );
}
