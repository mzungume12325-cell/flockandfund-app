"use client";

import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, IconButton, Skeleton, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Locale, UserHelper } from "@churchapps/apphelper";
import { Permissions } from "@churchapps/helpers";
import { useQueryClient } from "@tanstack/react-query";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { SongSheet, prettyChord } from "@/helpers/SongSheet";
import { DEFAULT_SONG_DISPLAY, DEFAULT_SONG_PREFS, SongStore, type SongDisplay, type SongPrefs } from "@/helpers/SongStore";
import { mobileTheme } from "../mobileTheme";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { QuietEmpty, SignInPrompt, StatusBadge } from "../kit";
import { SongDialog } from "../plans/SongDialog";
import { ChordDiagram, ChordSheet } from "../songs/ChordSheet";
import { DisplaySheet, KeyCapoSheet, NoteSheet, RoundButton } from "../songs/SongSheets";
import { SongEditor } from "../songs/SongEditor";
import { useSong } from "../songs/useSong";

const tc = mobileTheme.colors;

// Pixels a second for scroll speeds 1 to 5.
const SCROLL_SPEEDS = [10, 18, 28, 42, 60];

// Stage mode is always dark, whatever the church's colours are, so the phone doesn't light up the platform.
const STAGE_VARS = {
  "--mb-background": "#121212",
  "--mb-surface": "#1e1e1e",
  "--mb-surface-variant": "#262626",
  "--mb-text": "#ffffff",
  "--mb-text-secondary": "#b8b8b8",
  "--mb-primary": "#a9c1ee",
  "--mb-on-primary": "#10203a",
  "--mb-border": "#333333",
  "--mb-control": "#555555",
  "--mb-warning-bg": "#3a3016",
  "--mb-warning": "#f0c869",
  "--mb-disabled": "#666666"
} as React.CSSProperties;

interface Props { id: string; config: ConfigurationInterface }

const Chip = ({ children, onClick, testId }: { children: React.ReactNode; onClick: () => void; testId: string }) => (
  <Box component="button" type="button" onClick={onClick} data-testid={testId} sx={{ display: "inline-flex", alignItems: "center", gap: "2px", height: 38, pl: "12px", pr: "8px", borderRadius: "999px", border: `1px solid ${tc.border}`, bgcolor: tc.surface, color: tc.text, font: "inherit", fontSize: 15, fontWeight: 650, cursor: "pointer", flex: "none" }}>
    {children}<ExpandMoreIcon sx={{ fontSize: 18, color: tc.textSecondary }} />
  </Box>
);

const PlayerBar = ({ playing, onToggle, speed, onSpeed, onDisplay, pinned, bottom = 0 }: { playing: boolean; onToggle: () => void; speed: number; onSpeed: (s: number) => void; onDisplay?: () => void; pinned?: boolean; bottom?: number }) => (
  <Box
    data-testid="song-player"
    sx={pinned ? {
      // Pinned above the tab bar. Not "sticky": the app shell clips sideways overflow, which switches sticky off.
      position: "fixed",
      left: 0,
      right: 0,
      bottom: `${bottom}px`,
      zIndex: 5,
      display: "flex",
      justifyContent: "center",
      bgcolor: tc.surface,
      borderTop: `1px solid ${tc.border}`
    } : { flex: "none", display: "flex", justifyContent: "center", bgcolor: tc.surface, borderTop: `1px solid ${tc.border}`, pb: mobileTheme.safe.bottom }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", maxWidth: mobileTheme.contentMaxWidth, px: "16px", py: "12px", boxSizing: "border-box" }}>
      <RoundButton label={playing ? Locale.label("mobile.songSheet.pause") : Locale.label("mobile.songSheet.play")} onClick={onToggle} filled size={48} testId="song-play">{playing ? <PauseIcon /> : <PlayArrowIcon />}</RoundButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 15, lineHeight: "21px", fontWeight: 650, color: tc.text }} data-testid="song-play-state">{playing ? Locale.label("mobile.songSheet.scrolling") : Locale.label("mobile.songSheet.autoScroll")}</Typography>
        <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }} data-testid="song-speed">{Locale.label("mobile.songSheet.speedOf").replace("{}", String(speed))}</Typography>
      </Box>
      <RoundButton label={Locale.label("mobile.songSheet.slower")} onClick={() => onSpeed(speed - 1)} disabled={speed <= 1} size={48} testId="song-slower"><RemoveIcon /></RoundButton>
      <RoundButton label={Locale.label("mobile.songSheet.faster")} onClick={() => onSpeed(speed + 1)} disabled={speed >= 5} size={48} testId="song-faster"><AddIcon /></RoundButton>
      {onDisplay && <RoundButton label={Locale.label("mobile.songSheet.display")} onClick={onDisplay} size={48} testId="song-display"><Box component="span" sx={{ fontSize: 15, fontWeight: 650 }}>Aa</Box></RoundButton>}
    </Box>
  </Box>
);

export const SongDetail = ({ id }: Props) => {
  const context = useContext(UserContext);
  const loggedIn = !!context?.user?.firstName;
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useSong(id, loggedIn);

  const [display, setDisplay] = useState<SongDisplay>(DEFAULT_SONG_DISPLAY);
  const [prefs, setPrefs] = useState<SongPrefs>(DEFAULT_SONG_PREFS);
  const [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState(false);
  const [sheet, setSheet] = useState<"" | "key" | "display" | "files" | "edit">("");
  const [noteAnchor, setNoteAnchor] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tabBarHeight, setTabBarHeight] = useState(0);

  // The play bar sits right on top of the app's bottom tab bar, whatever height that is on this phone (none on a wide screen).
  useEffect(() => {
    const measure = () => {
      const bar = Array.from(document.querySelectorAll("nav")).find((n) => { const st = getComputedStyle(n); return st.position === "fixed" && st.bottom === "0px" && st.display !== "none"; });
      setTabBarHeight(bar ? Math.floor(bar.getBoundingClientRect().height) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const arrangementId = data?.bundle.arrangement.id || "";
  useEffect(() => { setDisplay(SongStore.loadDisplay()); }, []);
  useEffect(() => { if (arrangementId) setPrefs(SongStore.loadPrefs(arrangementId)); }, [arrangementId]);

  const changeDisplay = (d: SongDisplay) => { setDisplay(d); SongStore.saveDisplay(d); };
  const changePrefs = (p: SongPrefs) => { setPrefs(p); if (arrangementId) SongStore.savePrefs(arrangementId, p); };

  const bundle = data?.bundle;
  const teamKey = bundle?.arrangementKey.keySignature || bundle?.songDetail?.keySignature || "";
  const teamIdx = SongSheet.keyIndex(teamKey);
  const writtenIdx = SongSheet.keyIndex(bundle?.songDetail?.keySignature) ?? teamIdx;
  const minor = SongSheet.isMinorKey(teamKey);
  const hasKey = teamIdx !== undefined && writtenIdx !== undefined;
  const keyIdx = hasKey ? (prefs.keyIndex ?? teamIdx) : 0;
  const capo = hasKey ? prefs.capo : 0;

  const sections = useMemo(() => {
    const parsed = SongSheet.parse(bundle?.arrangement.lyrics);
    if (!hasKey) return parsed;
    const steps = SongSheet.playSteps(writtenIdx as number, keyIdx, capo);
    return SongSheet.transpose(parsed, steps, SongSheet.prefersFlats(SongSheet.shapesKeyIndex(keyIdx, capo), minor));
  }, [bundle?.arrangement.lyrics, hasKey, writtenIdx, keyIdx, capo, minor]);
  const chords = useMemo(() => SongSheet.chordsUsed(sections), [sections]);

  // Auto-scroll: the page itself, or the stage screen when that is open.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry += (SCROLL_SPEEDS[display.speed - 1] || SCROLL_SPEEDS[2]) * Math.min(0.1, (now - last) / 1000);
      last = now;
      const step = Math.floor(carry);
      const el = stage ? stageRef.current : null;
      if (step > 0) {
        carry -= step;
        if (el) el.scrollTop += step; else window.scrollBy(0, step);
      }
      const atEnd = el
        ? el.scrollTop + el.clientHeight >= el.scrollHeight - 1
        : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1;
      if (atEnd) { setPlaying(false); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, display.speed, stage]);

  // Keep the screen on while a song is open, where the phone allows it.
  useEffect(() => {
    if (!display.keepAwake || !bundle || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    const ask = () => {
      (navigator as unknown as { wakeLock: { request: (type: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen").then((l: { release: () => Promise<void> }) => { if (gone) l.release().catch(() => {}); else lock = l; }).catch(() => {});
    };
    const onVisible = () => { if (document.visibilityState === "visible") ask(); };
    ask();
    document.addEventListener("visibilitychange", onVisible);
    return () => { gone = true; document.removeEventListener("visibilitychange", onVisible); lock?.release().catch(() => {}); };
  }, [display.keepAwake, !!bundle]);

  // The page behind must not scroll while the stage screen is open.
  useEffect(() => {
    if (!stage) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [stage]);

  if (!loggedIn) return <SignInPrompt title={Locale.label("mobile.songs.signedOutTitle")} lede={Locale.label("mobile.songs.signedOutBody")} />;

  if (isLoading) return <Box sx={{ px: { xs: "16px", md: 0 } }}><Skeleton variant="text" width="60%" height={36} /><Skeleton variant="text" width="35%" /><Skeleton variant="rounded" height={260} sx={{ mt: 2 }} /></Box>;
  if (isError || !bundle) return <Box sx={{ px: { xs: "16px", md: 0 } }}><LoadErrorAlert onRetry={() => refetch()} /></Box>;

  const canEdit = !data.fromCopy && UserHelper.checkAccess(Permissions.contentApi.content.edit);
  const title = bundle.songDetail?.title || bundle.arrangement.name || Locale.label("mobile.screenTitles.songs");
  const bpm = bundle.arrangement.bpm || bundle.songDetail?.bpm;
  const meter = bundle.arrangement.meter || bundle.songDetail?.meter;
  const facts = [bpm ? Locale.label("mobile.songSheet.bpm").replace("{}", String(bpm)) : "", meter || ""].filter(Boolean).join(" · ");
  const hasNotes = Object.keys(prefs.notes).length > 0;
  const hasWords = sections.length > 0;

  const saveNote = (text: string) => {
    if (noteAnchor === null) return;
    const notes = { ...prefs.notes };
    if (text) notes[noteAnchor] = text; else delete notes[noteAnchor];
    changePrefs({ ...prefs, notes });
    setNoteAnchor(null);
  };

  const sheetBody = (size: number) => (<>
    {display.diagrams && display.showChords && chords.length > 0 && (
      <Box sx={{ mb: "20px" }} data-testid="song-diagrams">
        <Typography component="h3" sx={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: tc.textSecondary, mb: "8px" }}>{Locale.label("mobile.songSheet.chordsInSong")}</Typography>
        <Box sx={{ display: "flex", gap: "8px", overflowX: "auto", pb: "4px" }}>{chords.map((c) => <ChordDiagram key={c} chord={c} />)}</Box>
      </Box>
    )}
    <ChordSheet sections={sections} showChords={display.showChords} textSize={size} notes={prefs.notes} onNote={setNoteAnchor} />
  </>);

  return (
    <Box data-testid="song-screen" sx={{ px: { xs: "16px", md: 0 }, pb: hasWords ? "88px" : 0 }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: "8px", mt: "4px" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: 22, lineHeight: "28px", fontWeight: 650, color: tc.text, overflowWrap: "anywhere" }}>{title}</Typography>
          {bundle.songDetail?.artist && <Typography sx={{ fontSize: 13.5, lineHeight: "19px", color: tc.textSecondary }}>{bundle.songDetail.artist}</Typography>}
        </Box>
        {canEdit && <IconButton aria-label={Locale.label("mobile.songSheet.editSong")} onClick={() => setSheet("edit")} sx={{ color: tc.text }} data-testid="song-edit"><EditOutlinedIcon /></IconButton>}
        <IconButton aria-label={Locale.label("mobile.songSheet.filesAndDetails")} onClick={() => setSheet("files")} sx={{ color: tc.text }} data-testid="song-more"><MoreHorizIcon /></IconButton>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", mt: "12px" }}>
        {hasKey && <Chip onClick={() => setSheet("key")} testId="song-key-chip">{Locale.label("mobile.songSheet.keyChip").replace("{}", prettyChord(SongSheet.keyName(keyIdx, minor)))}</Chip>}
        {hasKey && <Chip onClick={() => setSheet("key")} testId="song-capo-chip">{capo ? Locale.label("mobile.songSheet.capoChip").replace("{}", String(capo)) : Locale.label("mobile.songSheet.capoChipOff")}</Chip>}
        {facts && <Typography component="span" sx={{ fontSize: 13, color: tc.textSecondary }}>{facts}</Typography>}
        {data.fromCopy && <StatusBadge tone="warn" data-testid="song-offline">{Locale.label("mobile.songSheet.savedCopy")}</StatusBadge>}
      </Box>

      <Box sx={{ mt: "20px" }}>
        {hasWords ? (<>
          {!hasNotes && <Typography sx={{ fontSize: 13, color: tc.textSecondary, mb: "16px" }}>{Locale.label("mobile.songSheet.noteTip")}</Typography>}
          {sheetBody(display.textSize)}
        </>) : (
          <QuietEmpty>
            {Locale.label("mobile.songSheet.noWords")}
            {canEdit && <Box sx={{ mt: "12px" }}><Button variant="outlined" onClick={() => setSheet("edit")}>{Locale.label("mobile.songSheet.addWords")}</Button></Box>}
          </QuietEmpty>
        )}
      </Box>

      {hasWords && <PlayerBar pinned bottom={tabBarHeight} playing={playing && !stage} onToggle={() => setPlaying(!playing)} speed={display.speed} onSpeed={(s) => changeDisplay({ ...display, speed: s })} onDisplay={() => setSheet("display")} />}

      {stage && (
        <Box data-testid="song-stage" style={STAGE_VARS} sx={{ position: "fixed", inset: 0, zIndex: 1250, bgcolor: tc.background, color: tc.text, display: "flex", flexDirection: "column" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: "8px", px: "16px", pt: `calc(12px + ${mobileTheme.safe.top})`, pb: "12px" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography component="h2" sx={{ fontSize: 20, lineHeight: "26px", fontWeight: 650, color: tc.text }}>{title}</Typography>
              {hasKey && <Typography sx={{ fontSize: 13, color: tc.textSecondary }}>{[Locale.label("mobile.songSheet.keyChip").replace("{}", prettyChord(SongSheet.keyName(keyIdx, minor))), capo ? Locale.label("mobile.songSheet.capoChip").replace("{}", String(capo)) : ""].filter(Boolean).join(" · ")}</Typography>}
            </Box>
            <Button onClick={() => { setStage(false); setPlaying(false); }} sx={{ color: tc.primary, fontWeight: 650 }} data-testid="stage-exit">{Locale.label("mobile.songSheet.exitStage")}</Button>
          </Box>
          <Box ref={stageRef} data-testid="stage-scroll" sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: "16px", pb: "40vh" }}>{sheetBody(Math.max(display.textSize, 2))}</Box>
          <PlayerBar playing={playing} onToggle={() => setPlaying(!playing)} speed={display.speed} onSpeed={(s) => changeDisplay({ ...display, speed: s })} />
        </Box>
      )}

      {hasKey && <KeyCapoSheet open={sheet === "key"} onClose={() => setSheet("")} teamKeyIndex={teamIdx as number} minor={minor} keyIndex={keyIdx} capo={capo} onChange={(k, c) => changePrefs({ ...prefs, keyIndex: k === teamIdx ? null : k, capo: c })} />}
      <DisplaySheet open={sheet === "display"} onClose={() => setSheet("")} display={display} onChange={changeDisplay} stage={stage} onStage={(on) => { setStage(on); setPlaying(false); }} />
      <NoteSheet open={noteAnchor !== null} onClose={() => setNoteAnchor(null)} value={noteAnchor !== null ? prefs.notes[noteAnchor] || "" : ""} onSave={saveNote} />
      {sheet === "files" && <SongDialog arrangementKeyId={id} onClose={() => setSheet("")} />}
      <SongEditor open={sheet === "edit"} onClose={() => setSheet("")} arrangement={bundle.arrangement} songKey={bundle.songDetail?.keySignature || teamKey} onSaved={() => { setSheet(""); queryClient.invalidateQueries({ queryKey: ["songBundle", id] }); }} />
    </Box>
  );
};
