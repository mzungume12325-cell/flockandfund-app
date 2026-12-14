"use client";

// Flock & Fund: one sermon in the member app, in the look of the Sermons screen (Figma sermons 55:369, list row 52:13):
// the player, the title in serif, Watch and Listen as pill buttons, then what else can be done as list rows.
import React, { useMemo, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Box, Button, Skeleton, Snackbar, Typography } from "@mui/material";
import Link from "next/link";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import ShareIcon from "@mui/icons-material/Share";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import type { PlaylistInterface, SermonInterface } from "@churchapps/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { PageHead, QuietEmpty } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, screenSx } from "../ListCard";
import { MediaFrame, SermonRow, sermonHref, sermonMeta, useChurchPlaylists, useChurchSermons } from "../SermonCard";
import { sermonThumbnail } from "@/helpers/sermonList";
import { shareLink } from "@/helpers/shareLink";
import { buildEmbedUrl, buildExternalUrl, sermonAudioUrl, sermonDownloadHref } from "../sermonAudio";

interface Props {
  id: string;
  config: ConfigurationInterface;
}

export const SermonDetail = ({ id, config }: Props) => {
  const tc = mobileTheme.colors;
  const churchId = config?.church?.id;

  const [showVideo, setShowVideo] = useState(false);
  const [showAudio, setShowAudio] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const { data: sermon = null, isLoading: loading, isError, refetch } = useQuery<SermonInterface | null>({
    queryKey: ["sermon", churchId, id],
    queryFn: async () => {
      let found: SermonInterface | null = null;
      if (churchId) {
        const list = await ApiHelper.getAnonymous(`/sermons/public/${churchId}`, "ContentApi");
        if (Array.isArray(list)) {
          found = list.find((s: SermonInterface) => s && s.id === id) || null;
        }
      }
      if (!found) {
        try {
          const direct = await ApiHelper.getAnonymous(`/sermons/${id}`, "ContentApi");
          if (direct && direct.id) found = direct as SermonInterface;
        } catch {

        }
      }
      return found;
    },
    enabled: !!id
  });

  const searchParams = useSearchParams();
  const paramPlaylistId = searchParams?.get("playlistId") || undefined;
  const paramPlaylistTitle = searchParams?.get("playlistTitle") || undefined;

  const playlistId = sermon?.playlistId || paramPlaylistId;

  const { data: playlistTitle } = useQuery<string | null>({
    queryKey: ["sermon-playlist-title", churchId, playlistId],
    queryFn: async () => {
      if (!churchId || !playlistId) return null;
      try {
        const list = await ApiHelper.getAnonymous(`/playlists/public/${churchId}`, "ContentApi");
        if (Array.isArray(list)) {
          const match = list.find((p: PlaylistInterface) => p && p.id === playlistId) as PlaylistInterface | undefined;
          return match?.title || null;
        }
      } catch {

      }
      return null;
    },
    enabled: !!churchId && !!playlistId,
    placeholderData: paramPlaylistTitle,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
  });

  const { data: churchSermons = [] } = useChurchSermons(playlistId ? churchId : undefined);
  // Series image stands in for sermons that have none of their own.
  const { data: playlists = [] } = useChurchPlaylists(playlistId ? churchId : undefined);
  const inSeries = useMemo(() => churchSermons.filter((s) => s.playlistId === playlistId && s.id !== id).slice(0, 3), [churchSermons, playlistId, id]);

  const embedUrl = useMemo(() => buildEmbedUrl(sermon), [sermon]);
  const externalUrl = useMemo(() => buildExternalUrl(sermon), [sermon]);
  const audioUrl = useMemo(() => sermonAudioUrl(sermon), [sermon]);

  const handleShare = useCallback(async () => {
    if (!sermon) return;
    const shareUrl =
      externalUrl ||
      (typeof window !== "undefined" ? window.location.href : "");
    const title = sermon.title || Locale.label("mobile.screenTitles.sermonDetails");
    const text = `${Locale.label("mobile.details.checkOutSermon").replace("{}", title)} ${shareUrl}`.trim();

    const result = await shareLink({ title, text, url: shareUrl });
    if (result === "copied") setSnackbar(Locale.label("mobile.details.linkCopied"));
    else if (result === "failed") setSnackbar(Locale.label("mobile.details.unableToShare"));
  }, [sermon, externalUrl]);

  const handleOpenExternal = useCallback(() => {
    if (!externalUrl || typeof window === "undefined") return;
    window.open(externalUrl, "_blank", "noopener,noreferrer");
  }, [externalUrl]);

  if (loading) {
    return (
      <Box data-testid="sermon-screen" sx={screenSx}>
        <Skeleton variant="rounded" data-testid="sermon-loading" sx={{ width: "100%", maxWidth: 880, height: "auto", aspectRatio: "16 / 9", borderRadius: "16px" }} />
        <PageHead title={<Skeleton variant="text" width="60%" />} sx={headSx} />
      </Box>
    );
  }

  if (isError || !sermon) {
    return (
      <Box data-testid="sermon-screen" sx={screenSx}>
        <PageHead title={Locale.label(isError ? "mobile.screenTitles.sermonDetails" : "mobile.sermons.sermonNotFound")} sx={headSx} />
        <Box data-testid={isError ? "sermon-load-error" : "sermon-not-found"} sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          {isError
            ? <Notice tone="error">{Locale.label("mobile.sermons.sermonLoadError")}</Notice>
            : <QuietEmpty>{Locale.label("mobile.sermons.notFoundBody")}</QuietEmpty>}
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {isError && <Button variant="contained" data-testid="sermon-retry" onClick={() => refetch()}>{Locale.label("mobile.sermons.tryAgain")}</Button>}
            <Button variant="outlined" component={Link} href="/mobile/sermons">{Locale.label("mobile.details.backToSermons")}</Button>
          </Box>
        </Box>
      </Box>
    );
  }

  const description = sermon.description;
  const canPlay = !!embedUrl;
  const showPlayer = showVideo && canPlay;
  const canListen = !!audioUrl;
  const showListener = showAudio && canListen;
  const watch = () => { setShowAudio(false); setShowVideo(true); };
  const listen = () => { setShowVideo(false); setShowAudio(true); };
  const sermonTitle = sermon.title || Locale.label("mobile.components.untitledSermon");
  const seriesHref = playlistId ? `/mobile/playlist/${playlistId}${playlistTitle ? `?title=${encodeURIComponent(playlistTitle)}` : ""}` : "";
  const goldSx = { bgcolor: tc.gold, color: "#1A1917", "&:hover": { bgcolor: tc.gold } } as const;
  const rowIcon = (icon: React.ReactNode) => <Box aria-hidden sx={{ width: 24, height: 24, flex: "none", color: tc.textSecondary, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</Box>;

  return (
    <Box data-testid="sermon-screen" sx={screenSx}>
      <Box sx={{ maxWidth: 880, width: "100%" }}>
        {showPlayer
          ? (
            <MediaFrame>
              <iframe
                src={embedUrl!}
                title={sermonTitle}
                data-testid="sermon-player"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                allow="autoplay; fullscreen; picture-in-picture"
              />
            </MediaFrame>
          )
          : (
            <MediaFrame
              src={sermonThumbnail(sermon, playlists)}
              kicker={playlistTitle || undefined}
              title={sermonTitle}
              play={canPlay}
              onClick={canPlay ? watch : undefined}
              ariaLabel={canPlay ? Locale.label("mobile.components.playSermon") : undefined}
            />
          )}
        {showListener && (
          <Box sx={{ pt: "12px" }}>
            <audio controls autoPlay preload="none" src={audioUrl!} style={{ width: "100%", display: "block" }} data-testid="sermon-audio" />
          </Box>
        )}
      </Box>

      <PageHead title={sermonTitle} lede={sermonMeta(sermon) || undefined} sx={headSx}>
        {canPlay && !showPlayer && (
          <Button onClick={watch} data-testid="sermon-watch" startIcon={<PlayArrowIcon />} sx={goldSx}>
            {Locale.label("mobile.sermons.watch")}
          </Button>
        )}
        {canListen && !showListener && (
          <Button variant={canPlay ? "outlined" : "text"} onClick={listen} data-testid="sermon-listen" startIcon={<HeadphonesIcon />} sx={canPlay ? { bgcolor: tc.surface } : goldSx}>
            {Locale.label("mobile.sermons.listen")}
          </Button>
        )}
        <Button variant="outlined" onClick={handleShare} data-testid="sermon-share" startIcon={<ShareIcon />} sx={{ bgcolor: tc.surface }}>
          {Locale.label("mobile.details.share")}
        </Button>
      </PageHead>

      {(externalUrl || (canListen && churchId) || (playlistTitle && seriesHref)) && (
        <ListCard data-testid="sermon-more">
          {playlistTitle && seriesHref && (
            <ListRow href={seriesHref} data-testid="sermon-series-link" label={Locale.label("mobile.sermons.partOfSeries").replace("{}", playlistTitle)} chevron />
          )}
          {externalUrl && (
            <ListRow onClick={handleOpenExternal} data-testid="sermon-open-link" leading={rowIcon(<OpenInNewIcon sx={{ fontSize: 20 }} />)} label={Locale.label("mobile.sermons.openVideoSite")} sx={{ minHeight: 48, py: "12px" }} />
          )}
          {canListen && churchId && (
            <ListRow href={sermonDownloadHref(churchId, sermon.id!)} plainLink {...({ download: "" } as { "aria-label"?: string })} data-testid="sermon-download" leading={rowIcon(<FileDownloadOutlinedIcon sx={{ fontSize: 20 }} />)} label={Locale.label("mobile.details.downloadAudio")} sx={{ minHeight: 48, py: "12px" }} />
          )}
        </ListCard>
      )}

      {description && (
        <ListSection title={Locale.label("mobile.details.about")} testId="sermon-about">
          <Box sx={{ ...cardSx, p: "12px 16px" }}>
            <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {description}
            </Typography>
          </Box>
        </ListSection>
      )}

      {playlistId && (
        <ListSection title={Locale.label("mobile.sermons.inThisSeries")} testId="sermon-in-series">
          {inSeries.length > 0
            ? (
              <ListCard>
                {inSeries.map((s) => <SermonRow key={s.id} sermon={s} href={sermonHref(s, { playlistId, playlistTitle: playlistTitle || undefined })} />)}
                <ListRow href={seriesHref} label={Locale.label("mobile.sermons.allInSeries")} chevron />
              </ListCard>
            )
            : <Box sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.sermons.noOtherSermons")}</QuietEmpty></Box>}
        </ListSection>
      )}

      <Snackbar
        open={!!snackbar}
        autoHideDuration={3000}
        onClose={() => setSnackbar(null)}
        message={snackbar || ""}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Box>
  );
};

export default SermonDetail;
