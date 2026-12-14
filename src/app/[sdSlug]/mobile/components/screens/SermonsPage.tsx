"use client";

// Flock & Fund: the member Sermons screen, built from the Figma design (sermons 55:369, list row 52:13): the latest
// sermon on the brand card, the live service on the gold one, then earlier sermons and the series as white list cards.
// ?view=all is every sermon with a search; ?view=series is every series.
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import LiveTvIcon from "@mui/icons-material/LiveTv";
import VideoLibraryOutlinedIcon from "@mui/icons-material/VideoLibraryOutlined";
import { Locale } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import { DateHelper, type PlaylistInterface, type SermonInterface } from "@churchapps/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { EnvironmentHelper } from "@/helpers/EnvironmentHelper";
import { mobileTheme, onBackgroundVars } from "../mobileTheme";
import { BackVerb, FilterPills, PageHead, QuietEmpty, SearchField, useSliceView } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, pressSx, screenSx } from "../ListCard";
import { PlayDot, SermonRow, sermonHref, sermonMeta, useChurchPlaylists, useChurchSermons } from "../SermonCard";
import { sermonAudioUrl, sermonHasVideo } from "../sermonAudio";
import { nextService, type ServiceLike } from "../../helpers/memberSermons";

interface Props {
  config: ConfigurationInterface;
}

interface StreamConfigPayload {
  services?: ServiceLike[];
}

// How many earlier sermons and series the first screen shows before "All sermons" and "All series".
const EARLIER_COUNT = 5;
const SERIES_COUNT = 3;

const labelSx = { fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase" } as const;
const goldButtonSx = { bgcolor: mobileTheme.colors.gold, color: "#1A1917", "&:hover": { bgcolor: mobileTheme.colors.gold } } as const;

const formatStart = (date: Date) => {
  try {
    const d = date.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" });
    const t = date.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" });
    return `${d}, ${t}`;
  } catch {
    return date.toString();
  }
};

const sermonYear = (s: SermonInterface) => (s.publishDate ? new Date(s.publishDate).getFullYear() : 0);

const playlistHref = (p: PlaylistInterface) => `/mobile/playlist/${p.id}${p.title ? `?title=${encodeURIComponent(p.title)}` : ""}`;

const RowSkeletons = ({ count = 3 }: { count?: number }) => (
  <ListCard data-testid="sermons-loading">
    {Array.from({ length: count }).map((_, i) => (
      <Box key={i} sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 56, px: "12px", py: "8px", boxSizing: "border-box" }}>
        <Skeleton variant="circular" width={40} height={40} sx={{ flex: "none" }} />
        <Box sx={{ flex: 1 }}><Skeleton variant="text" width="60%" /><Skeleton variant="text" width="35%" /></Box>
      </Box>
    ))}
  </ListCard>
);

export const SermonsPage = ({ config }: Props) => {
  const tc = mobileTheme.colors;
  const churchId = config?.church?.id;
  const keyName = config?.church?.subDomain;
  const [view, setView] = useSliceView();
  const [search, setSearch] = useState("");
  const [year, setYear] = useState<number | "all" | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30 * 1000);
    return () => clearInterval(interval);
  }, []);

  const { data: sermons = [], isLoading: sermonsLoading, isError: sermonsError, refetch: refetchSermons } = useChurchSermons(churchId);

  const { data: playlists = [], isLoading: playlistsLoading, isError: playlistsError, refetch: refetchPlaylists } = useChurchPlaylists(churchId);

  const { data: streamConfig } = useQuery<StreamConfigPayload | null>({
    queryKey: ["sermons-stream", keyName],
    queryFn: async () => {
      try {
        const res = await fetch(`${EnvironmentHelper.Common.ContentApi}/preview/data/${keyName}`);
        if (!res.ok) return null;
        return (await res.json()) as StreamConfigPayload;
      } catch {
        return null;
      }
    },
    enabled: !!keyName,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  const service = useMemo(() => nextService(streamConfig?.services, nowMs), [streamConfig, nowMs]);

  const latest = sermons[0] || null;

  const playlistTitles = useMemo(() => new Map(playlists.map((p) => [p.id, p.title])), [playlists]);
  const seriesCounts = useMemo(() => {
    const counts = new Map<string, number>();
    sermons.forEach((s) => { if (s.playlistId) counts.set(s.playlistId, (counts.get(s.playlistId) || 0) + 1); });
    return counts;
  }, [sermons]);

  const years = useMemo(() => Array.from(new Set(sermons.map(sermonYear).filter(Boolean))).sort((a, b) => b - a), [sermons]);
  const activeYear = year ?? years[0] ?? "all";

  const filteredSermons = useMemo(() => {
    const needle = search.trim().toLowerCase();
    // Search spans every year; the year pills only browse.
    if (needle) return sermons.filter((s) => `${s.title || ""} ${s.description || ""}`.toLowerCase().includes(needle));
    return activeYear === "all" ? sermons : sermons.filter((s) => sermonYear(s) === activeYear);
  }, [sermons, search, activeYear]);

  const title = Locale.label("mobile.screenTitles.sermons");
  const backToSermons = <BackVerb label={Locale.label("mobile.details.backToSermons")} onClick={() => setView("")} />;
  const countWords = (n: number) => (n === 1 ? Locale.label("mobile.sermons.sermonCountOne") : Locale.label("mobile.sermons.sermonCountMany").replace("{}", String(n)));

  const playlistRow = (p: PlaylistInterface) => {
    const count = seriesCounts.get(p.id || "") || 0;
    return (
      <ListRow
        key={p.id}
        href={playlistHref(p)}
        data-testid="series-row"
        leading={<PlayDot><VideoLibraryOutlinedIcon sx={{ fontSize: 20 }} /></PlayDot>}
        label={p.title || Locale.label("mobile.details.untitledSeries")}
        line={count ? countWords(count) : p.description || undefined}
        chevron
        sx={{ minHeight: 56, "& > div > span:first-of-type": { fontWeight: 600 } }}
      />
    );
  };

  if (sermonsError || playlistsError) {
    return (
      <Box data-testid="sermons-screen" sx={screenSx}>
        <PageHead title={title} sx={headSx} />
        <Box data-testid="sermons-load-error" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          <Notice tone="error">{Locale.label("mobile.sermons.loadError")}</Notice>
          <Button variant="outlined" data-testid="sermons-retry" onClick={() => { if (sermonsError) refetchSermons(); if (playlistsError) refetchPlaylists(); }}>
            {Locale.label("mobile.sermons.tryAgain")}
          </Button>
        </Box>
      </Box>
    );
  }

  if (view === "all") {
    return (
      <Box data-testid="sermons-screen" sx={screenSx}>
        <Box>
          <Box sx={{ mx: { xs: "-16px", md: 0 } }}>{backToSermons}</Box>
          <PageHead title={Locale.label("mobile.sermons.allSermons")} sx={headSx} />
        </Box>
        <SearchField value={search} onChange={setSearch} label={Locale.label("mobile.sermons.searchSermons")} testId="sermons-search" height={48} sx={{ borderRadius: "999px", bgcolor: tc.surface, pr: "2px", "& .MuiIconButton-root": { width: 44, height: 44 } }} />
        {years.length > 1 && !search.trim() && (
          <Box sx={{ ...onBackgroundVars, mx: { xs: "-16px", md: 0 }, px: { xs: "16px", md: 0 }, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, "& button": { minHeight: 44, minWidth: 56, bgcolor: tc.surface }, "& button[aria-pressed=\"true\"]": { bgcolor: tc.selected } }}>
            <FilterPills<number | "all">
              label={Locale.label("mobile.sermons.filterByYear")}
              value={activeYear}
              onChange={setYear}
              options={[...years.map((y) => ({ value: y, label: String(y) })), { value: "all" as const, label: Locale.label("mobile.sermons.allYears") }]}
            />
          </Box>
        )}
        {sermonsLoading && <RowSkeletons count={5} />}
        {!sermonsLoading && filteredSermons.length > 0 && (
          <ListCard data-testid="sermons-all">{filteredSermons.map((s) => <SermonRow key={s.id} sermon={s} href={sermonHref(s)} />)}</ListCard>
        )}
        {!sermonsLoading && filteredSermons.length === 0 && (
          <Box data-testid="sermons-none" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label(sermons.length ? "mobile.sermons.noMatches" : "mobile.sermons.noSermons")}</QuietEmpty></Box>
        )}
      </Box>
    );
  }

  if (view === "series") {
    return (
      <Box data-testid="sermons-screen" sx={screenSx}>
        <Box>
          <Box sx={{ mx: { xs: "-16px", md: 0 } }}>{backToSermons}</Box>
          <PageHead title={Locale.label("mobile.sermons.allSeries")} sx={headSx} />
        </Box>
        {playlistsLoading && <RowSkeletons count={4} />}
        {!playlistsLoading && playlists.length === 0 && <Box data-testid="series-none" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.sermons.noSeries")}</QuietEmpty></Box>}
        {!playlistsLoading && playlists.length > 0 && <ListCard data-testid="series-all">{playlists.map(playlistRow)}</ListCard>}
      </Box>
    );
  }

  const loading = sermonsLoading || playlistsLoading;
  const earlier = sermons.slice(1, 1 + EARLIER_COUNT);
  const audioOnly = !!latest && !!sermonAudioUrl(latest) && !sermonHasVideo(latest);
  const latestSeries = latest ? playlistTitles.get(latest.playlistId || "") : undefined;

  const liveCard = service && (
    service.isLive
      ? (
        <Box data-testid="sermons-live" data-live="true" sx={{ bgcolor: tc.goldBg, borderRadius: "16px", p: "12px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "2px" }}>
          <Typography component="h2" sx={{ ...labelSx, color: tc.goldText, display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: tc.error }} />
            {Locale.label("mobile.sermons.liveNow")}
          </Typography>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{service.title || Locale.label("mobile.sermons.liveService")}</Typography>
          <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{service.description || Locale.label("mobile.sermons.liveNowBody")}</Typography>
          <Button component={Link} href="/mobile/stream" data-testid="sermons-watch-live" startIcon={<LiveTvIcon />} sx={{ ...goldButtonSx, mt: "10px" }}>
            {Locale.label("mobile.screens.watchLive")}
          </Button>
        </Box>
      )
      : (
        <Box component={Link} href="/mobile/stream" data-testid="sermons-live" data-live="false" sx={{ ...pressSx, "&:active": { opacity: 0.85 }, bgcolor: tc.goldBg, borderRadius: "16px", p: "12px", minHeight: 44, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "2px", textDecoration: "none" }}>
          <Typography component="h2" sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{service.title || Locale.label("mobile.sermons.nextLive")}</Typography>
          <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label("mobile.sermons.nextLiveBody").replace("{}", formatStart(service.start))}</Typography>
        </Box>
      )
  );

  return (
    <Box data-testid="sermons-screen" sx={screenSx}>
      <PageHead title={title} sx={headSx} />

      {loading && (
        <>
          <Skeleton variant="rounded" data-testid="sermons-loading" sx={{ width: "100%", height: 168, borderRadius: "24px" }} />
          <RowSkeletons />
        </>
      )}

      {/* A service that is on right now comes before everything else. */}
      {!loading && service?.isLive && liveCard}

      {!loading && latest && (
        <Box component="section" data-testid="sermons-latest" aria-label={Locale.label("mobile.sermons.latest")} sx={{ bgcolor: tc.primary, color: tc.onPrimary, borderRadius: "24px", p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px", minWidth: 0 }}>
          <Typography sx={{ ...labelSx, color: "#E0A93B" }}>{Locale.label("mobile.sermons.latest")}</Typography>
          <Typography component="h2" sx={{ fontFamily: mobileTheme.fonts.serif, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-0.25px", color: "inherit", overflowWrap: "anywhere", maxWidth: "100%" }}>
            {latest.title || Locale.label("mobile.components.untitledSermon")}
          </Typography>
          {(latestSeries || sermonMeta(latest)) && (
            <Typography sx={{ fontSize: 15, lineHeight: "22px", color: "inherit", overflowWrap: "anywhere" }}>{[latestSeries, sermonMeta(latest)].filter(Boolean).join(" · ")}</Typography>
          )}
          <Box sx={{ pt: "6px" }}>
            <Button component={Link} href={sermonHref(latest)} data-testid="sermons-watch-latest" startIcon={audioOnly ? <HeadphonesIcon /> : <PlayArrowIcon />} sx={{ ...goldButtonSx, px: "16px" }}>
              {Locale.label(audioOnly ? "mobile.sermons.listen" : "mobile.sermons.watch")}
            </Button>
          </Box>
        </Box>
      )}

      {!loading && !service?.isLive && liveCard}

      {!loading && sermons.length === 0 && (
        <Box data-testid="sermons-empty" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.sermons.noSermons")}</QuietEmpty></Box>
      )}

      {!loading && earlier.length > 0 && (
        <ListSection title={Locale.label("mobile.sermons.earlier")} testId="sermons-earlier">
          <ListCard>
            {earlier.map((s) => <SermonRow key={s.id} sermon={s} href={sermonHref(s)} />)}
            <ListRow onClick={() => setView("all")} data-testid="sermons-all-link" label={Locale.label("mobile.sermons.allSermons")} value={String(sermons.length)} chevron />
          </ListCard>
        </ListSection>
      )}

      {!loading && playlists.length > 0 && (
        <ListSection title={Locale.label("mobile.screens.tabSeries")} testId="sermons-series">
          <ListCard>
            {playlists.slice(0, SERIES_COUNT).map(playlistRow)}
            {playlists.length > SERIES_COUNT && <ListRow onClick={() => setView("series")} data-testid="series-all-link" label={Locale.label("mobile.sermons.allSeries")} value={String(playlists.length)} chevron />}
          </ListCard>
        </ListSection>
      )}
    </Box>
  );
};
