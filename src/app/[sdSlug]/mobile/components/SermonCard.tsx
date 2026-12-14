"use client";

// Flock & Fund: what the member app's sermon screens share (Figma sermons 55:369, list row 52:13): the church's
// sermons and series, the row of a sermon in a list and the 16:9 frame a sermon plays in.
import React from "react";
import Link from "next/link";
import { Box } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import { DateHelper, type PlaylistInterface, type SermonInterface } from "@churchapps/helpers";
import { newestSermonsFirst } from "@/helpers/sermonList";
import { mobileTheme } from "./mobileTheme";
import { hideBrokenImage } from "./kit";
import { ListRow } from "./ListCard";
import { sermonLine } from "../helpers/memberSermons";
import { sermonAudioUrl, sermonHasVideo } from "./sermonAudio";

const tc = mobileTheme.colors;

export const useChurchSermons = (churchId?: string) => useQuery<SermonInterface[]>({
  queryKey: ["sermons", churchId],
  queryFn: async () => {
    const result = await ApiHelper.getAnonymous(`/sermons/public/${churchId}`, "ContentApi");
    return newestSermonsFirst(result);
  },
  enabled: !!churchId,
  staleTime: 5 * 60 * 1000,
  gcTime: 15 * 60 * 1000
});

export const useChurchPlaylists = (churchId?: string) => useQuery<PlaylistInterface[]>({
  queryKey: ["playlists", churchId],
  queryFn: async () => {
    const result = await ApiHelper.getAnonymous(`/playlists/public/${churchId}`, "ContentApi");
    const list: PlaylistInterface[] = Array.isArray(result)
      ? result.filter((p: PlaylistInterface) => p && p.id && p.title)
      : [];
    list.sort((a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime());
    return list;
  },
  enabled: !!churchId,
  staleTime: 10 * 60 * 1000,
  gcTime: 30 * 60 * 1000
});

export const sermonHref = (sermon: SermonInterface, params?: Record<string, string | undefined>) => {
  const qs = new URLSearchParams();
  Object.entries(params || { title: sermon.title }).forEach(([k, v]) => { if (v) qs.set(k, v); });
  const s = qs.toString();
  return `/mobile/sermons/${sermon.id}${s ? `?${s}` : ""}`;
};

/** "November 29 · 41 minutes", and "Audio" for a sermon there is nothing to watch of. */
export const sermonMeta = (sermon: SermonInterface) => sermonLine(sermon, {
  locale: DateHelper.locale,
  minutes: { one: Locale.label("mobile.sermons.minutesOne"), many: Locale.label("mobile.sermons.minutesMany") },
  audio: !!sermonAudioUrl(sermon) && !sermonHasVideo(sermon) && Locale.label("mobile.sermons.audio")
});

/** The round play mark in front of a sermon (Figma "Play"). */
export const PlayDot = ({ children }: { children?: React.ReactNode }) => (
  <Box aria-hidden sx={{ width: 40, height: 40, flex: "none", borderRadius: "50%", bgcolor: tc.chip, color: tc.primary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, lineHeight: "18px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
    {children ?? <PlayArrowIcon sx={{ fontSize: 20 }} />}
  </Box>
);

/** One sermon in a white list card: the play mark, its title, then when it was and how long it runs. */
export const SermonRow = ({ sermon, href, leading }: { sermon: SermonInterface; href: string; leading?: React.ReactNode }) => (
  <ListRow
    href={href}
    data-testid="sermon-row"
    leading={leading ?? <PlayDot />}
    label={sermon.title || Locale.label("mobile.components.untitledSermon")}
    line={sermonMeta(sermon) || undefined}
    sx={{ minHeight: 56, "& > div > span:first-of-type": { fontWeight: 600 } }}
  />
);

// 16:9 media plate: the artwork when there is one, otherwise a primaryDeep title card. No scrims.
export const MediaFrame = ({ src, kicker, title, play, href, onClick, ariaLabel, children }: {
  src?: string | null;
  kicker?: React.ReactNode;
  title?: React.ReactNode;
  play?: boolean;
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
  children?: React.ReactNode;
}) => {
  const image = src?.trim();
  const interactive = !!(href || onClick);
  const body = children ?? (
    <>
      {image
        ? <Box component="img" src={image} alt="" onError={hideBrokenImage} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : (
          <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: "4px", p: "16px 18px", pr: play ? "76px" : "18px" }}>
            {kicker && <Box component="span" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.gold }}>{kicker}</Box>}
            {title && <Box component="span" sx={{ fontFamily: mobileTheme.fonts.serif, fontSize: 22, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>{title}</Box>}
          </Box>
        )}
      {play && (
        <Box component="span" sx={{ position: "absolute", right: 14, bottom: 14, width: 48, height: 48, borderRadius: "50%", bgcolor: tc.gold, color: "#1A1917", display: "grid", placeItems: "center" }}>
          <PlayArrowIcon />
        </Box>
      )}
    </>
  );
  const sx = {
    position: "relative",
    display: "block",
    width: "100%",
    aspectRatio: "16 / 9",
    borderRadius: "16px",
    overflow: "hidden",
    bgcolor: tc.primaryDeep,
    color: "#fff",
    textDecoration: "none",
    border: 0,
    p: 0,
    font: "inherit",
    textAlign: "left",
    cursor: interactive ? "pointer" : "default",
    "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 }
  } as const;
  if (href) return <Box component={Link} href={href} aria-label={ariaLabel} sx={sx}>{body}</Box>;
  if (onClick) return <Box component="button" type="button" onClick={onClick} aria-label={ariaLabel} sx={sx}>{body}</Box>;
  return <Box sx={sx}>{body}</Box>;
};
