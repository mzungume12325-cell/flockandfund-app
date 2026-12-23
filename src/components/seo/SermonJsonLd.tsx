import React from "react";
import type { ChurchInterface, SermonInterface } from "@churchapps/helpers";
import { getSermonEmbed } from "@/helpers/sermonEmbed";
import { absoluteUrl } from "@/helpers/siteOrigin";
import { sermonVideo } from "@/helpers/structuredData";
import { sermonAudioUrl } from "@/app/[sdSlug]/mobile/components/sermonAudio";

interface Props { church: ChurchInterface; sermon: SermonInterface; sdSlug: string; }

export function SermonJsonLd({ church, sermon, sdSlug }: Props) {
  if (!sermon?.title) return null;
  const { embedUrl, contentUrl } = getSermonEmbed(sermon);
  // A sermon with no video is described by its audio file, or not at all: a VideoObject needs a video.
  const audioUrl = embedUrl || contentUrl ? null : sermonAudioUrl(sermon);
  const thumbnail = absoluteUrl(sermon.thumbnail, sdSlug);
  if (!audioUrl) {
    const video = sermonVideo(church, sermon, thumbnail);
    return video && jsonLdScript(video);
  }

  const media: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "AudioObject",
    name: sermon.title,
    publisher: { "@type": "Organization", name: church.name }
  };
  if (sermon.description) media.description = sermon.description;
  if (thumbnail) media.thumbnailUrl = thumbnail;
  if (sermon.publishDate) {
    const d = new Date(sermon.publishDate);
    if (!isNaN(d.getTime())) media.uploadDate = d.toISOString();
  }
  media.contentUrl = audioUrl;
  if (typeof sermon.duration === "number" && sermon.duration > 0) media.duration = "PT" + Math.round(sermon.duration) + "S";

  return jsonLdScript(media);
}

const jsonLdScript = (payload: unknown) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, "\\u003c") }} />;
