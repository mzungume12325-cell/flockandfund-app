import React from "react";
import type { PlaylistInterface, SermonInterface } from "@churchapps/helpers";
import { fetchCached, type ConfigurationInterface } from "@/helpers/ConfigHelper";
import type { PageInterface } from "@/helpers/interfaces";
import { sermonThumbnail } from "@/helpers/sermonList";
import { absoluteUrl } from "@/helpers/siteOrigin";
import { sermonVideo } from "@/helpers/structuredData";
import { containsElementType } from "./pageElements";

interface Props { config: ConfigurationInterface; pageData?: PageInterface; sdSlug: string; sermonsPage?: boolean; }

const MAX_SERMONS = 25;

export async function SermonVideoJsonLd({ config, pageData, sdSlug, sermonsPage }: Props) {
  try {
    const church = config.church;
    if (!church?.id) return null;
    if (!sermonsPage && !containsElementType(pageData?.sections, "sermons")) return null;

    const sermons = await fetchCached<SermonInterface[]>("/sermons/public/" + church.id, "ContentApi", sdSlug);
    if (!Array.isArray(sermons) || sermons.length === 0) return null;

    // A sermon without its own picture shows its playlist's, as its page does.
    const playlists = await fetchCached<PlaylistInterface[]>("/playlists/public/" + church.id, "ContentApi", sdSlug).catch((): null => null);
    const data = sermons
      .map((sermon) => sermonVideo(church, sermon, absoluteUrl(sermonThumbnail(sermon, Array.isArray(playlists) ? playlists : null), sdSlug)))
      .filter((video) => !!video)
      .slice(0, MAX_SERMONS);

    if (data.length === 0) return null;
    const payload = data.length === 1 ? data[0] : data;
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, "\\u003c") }} />;
  } catch {
    return null;
  }
}
