"use client";

import React from "react";
import { Alert, Box, Button, Dialog, MenuItem, TextField, Typography } from "@mui/material";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import type { ArrangementInterface } from "@/helpers";
import { KEY_NAMES, SongSheet, prettyChord } from "@/helpers/SongSheet";
import { mobileTheme } from "../mobileTheme";
import { ChordSheet } from "./ChordSheet";

const tc = mobileTheme.colors;
const PARTS = ["Verse", "Chorus", "Bridge", "Tab"] as const;

export interface NewSongStart { title?: string; artist?: string; key?: string; bpm?: number; lyrics?: string }

interface Props {
  open: boolean;
  onClose: () => void;
  // Edit an existing song's words and chords…
  arrangement?: ArrangementInterface | null;
  songKey?: string;
  // …or write a new one (optionally starting from a song file that was brought in).
  start?: NewSongStart | null;
  onSaved: (arrangementKeyId?: string) => void;
}

// The chords a player reaches for first in a key: I, IV, V, vi and ii.
const commonChords = (key?: string) => {
  const idx = SongSheet.keyIndex(key);
  if (idx === undefined) return ["G", "C", "D", "Em", "Am"];
  const flats = SongSheet.prefersFlats(idx);
  const at = (steps: number, suffix = "") => SongSheet.transposeChord("C", idx + steps, flats) + suffix;
  return [at(0), at(5), at(7), at(9, "m"), at(2, "m")];
};

const pillSx = (brand: boolean) => ({
  height: 38,
  px: "14px",
  borderRadius: "999px",
  font: "inherit",
  fontSize: 15,
  fontWeight: 650,
  cursor: "pointer",
  flex: "none",
  border: brand ? 0 : `1px solid ${tc.border}`,
  bgcolor: brand ? tc.chip : tc.surface,
  color: brand ? tc.onChip : tc.text
});

export const SongEditor = ({ open, onClose, arrangement, songKey, start, onSaved }: Props) => {
  const isNew = !arrangement;
  const [tab, setTab] = React.useState<"edit" | "preview">("edit");
  const [text, setText] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [artist, setArtist] = React.useState("");
  const [key, setKey] = React.useState("G");
  const [other, setOther] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const area = React.useRef<HTMLTextAreaElement | null>(null);
  const cursor = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setTab("edit");
    setError("");
    setOther("");
    setText(arrangement?.lyrics || start?.lyrics || "");
    setTitle(start?.title || "");
    setArtist(start?.artist || "");
    setKey(SongSheet.keyIndex(start?.key) !== undefined ? KEY_NAMES[SongSheet.keyIndex(start?.key) as number] : "G");
  }, [open, arrangement, start]);

  // After a button changes the text, put the cursor back where the person was typing.
  React.useLayoutEffect(() => {
    if (cursor.current === null || !area.current) return;
    area.current.focus();
    area.current.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [text]);

  const activeKey = isNew ? key : songKey;
  const chords = React.useMemo(() => {
    const used = SongSheet.chordsUsed(SongSheet.parse(text));
    return [...new Set([...used, ...commonChords(activeKey)])].slice(0, 10);
  }, [text, activeKey]);

  const addChord = (chord: string) => {
    const at = area.current ? area.current.selectionStart : text.length;
    const next = SongSheet.insertChord(text, at, chord);
    cursor.current = next.cursor;
    setText(next.text);
  };

  const addPart = (part: string) => {
    const next = SongSheet.addPart(text, part);
    cursor.current = next.cursor;
    setText(next.text);
  };

  const addOther = () => {
    const chord = other.trim();
    if (!chord) return;
    if (!SongSheet.isChord(chord)) { setError(Locale.label("mobile.songSheet.notAChord").replace("{}", chord)); return; }
    setError("");
    setOther("");
    addChord(chord);
  };

  const save = async () => {
    if (isNew && !title.trim()) { setError(Locale.label("mobile.songSheet.needTitle")); setTab("edit"); return; }
    setSaving(true);
    setError("");
    try {
      if (!isNew) {
        await ApiHelper.post("/arrangements", [{ ...arrangement, lyrics: text }], "ContentApi");
        onSaved();
      } else {
        const [detail] = await ApiHelper.post("/songDetails", [{ title: title.trim(), artist: artist.trim(), seconds: 0, keySignature: key, bpm: start?.bpm }], "ContentApi");
        const [song] = await ApiHelper.post("/songs", [{ name: title.trim(), songDetailId: detail.id, dateAdded: new Date() }], "ContentApi");
        const [arr] = await ApiHelper.post("/arrangements", [{ songId: song.id, songDetailId: detail.id, name: "(Default)", lyrics: text, bpm: start?.bpm }], "ContentApi");
        const [ak] = await ApiHelper.post("/arrangementKeys", [{ arrangementId: arr.id, keySignature: key, shortDescription: "Default" }], "ContentApi");
        onSaved(ak.id);
      }
    } catch {
      setError(Locale.label("mobile.songSheet.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const hold = (e: React.MouseEvent) => e.preventDefault(); // keeps the keyboard and cursor where they are

  return (
    <Dialog open={open} onClose={onClose} fullScreen slotProps={{ paper: { sx: { bgcolor: tc.background, backgroundImage: "none", color: tc.text } } }}>
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%", maxWidth: 720, width: "100%", mx: "auto", pt: mobileTheme.safe.top }} data-testid="song-editor">
        <Box sx={{ display: "flex", alignItems: "center", gap: "8px", px: "8px", pt: "8px" }}>
          <Button onClick={onClose} sx={{ color: tc.textSecondary }} data-testid="editor-cancel">{Locale.label("mobile.songSheet.cancel")}</Button>
          <Typography component="h2" sx={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: 650 }}>{isNew ? Locale.label("mobile.songSheet.newSong") : Locale.label("mobile.songSheet.editSong")}</Typography>
          <Button onClick={save} disabled={saving} data-testid="editor-save">{Locale.label("mobile.songSheet.save")}</Button>
        </Box>
        <Box role="group" aria-label={Locale.label("mobile.songSheet.editOrPreview")} sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px", p: "4px", mx: "16px", mt: "8px", borderRadius: "12px", bgcolor: tc.surfaceVariant }}>
          {(["edit", "preview"] as const).map((t) => (
            <Box key={t} component="button" type="button" aria-pressed={tab === t} data-testid={"editor-tab-" + t} onClick={() => setTab(t)} sx={{ height: 38, border: 0, borderRadius: "8px", font: "inherit", fontSize: 15, fontWeight: 650, cursor: "pointer", bgcolor: tab === t ? tc.surface : "transparent", color: tab === t ? tc.primary : tc.textSecondary }}>
              {t === "edit" ? Locale.label("mobile.songSheet.tabEdit") : Locale.label("mobile.songSheet.tabPreview")}
            </Box>
          ))}
        </Box>
        {error && <Alert severity="error" sx={{ mx: "16px", mt: "8px" }} data-testid="editor-error">{error}</Alert>}

        <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: "16px", py: "12px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {tab === "edit" ? (<>
            {isNew && (
              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 96px", gap: "8px" }}>
                <TextField label={Locale.label("mobile.songSheet.songTitle")} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 45))} size="small" sx={{ gridColumn: "1 / -1" }} slotProps={{ htmlInput: { "data-testid": "editor-title" } }} />
                <TextField label={Locale.label("mobile.songSheet.songAuthor")} value={artist} onChange={(e) => setArtist(e.target.value.slice(0, 45))} size="small" />
                <TextField select label={Locale.label("mobile.songSheet.key")} value={key} onChange={(e) => setKey(e.target.value)} size="small">
                  {KEY_NAMES.map((k) => <MenuItem key={k} value={k}>{prettyChord(k)}</MenuItem>)}
                </TextField>
              </Box>
            )}
            <Box
              component="textarea"
              ref={area}
              value={text}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
              aria-label={Locale.label("mobile.songSheet.wordsAndChords")}
              placeholder={Locale.label("mobile.songSheet.editorPlaceholder")}
              spellCheck={false}
              data-testid="editor-text"
              sx={{ flex: 1, minHeight: 220, width: "100%", boxSizing: "border-box", resize: "none", p: "12px", borderRadius: "16px", border: `1px solid ${tc.border}`, bgcolor: tc.surface, color: tc.text, font: "inherit", fontSize: 15, lineHeight: "24px", "&:focus": { outline: `2px solid ${tc.primary}`, outlineOffset: -1 } }}
            />
          </>) : (
            <Box sx={{ flex: 1, p: "16px", borderRadius: "16px", border: `1px solid ${tc.border}`, bgcolor: tc.surface }} data-testid="editor-preview">
              {text.trim() ? <ChordSheet sections={SongSheet.parse(text)} /> : <Typography sx={{ color: tc.textSecondary, fontSize: 15 }}>{Locale.label("mobile.songSheet.previewEmpty")}</Typography>}
            </Box>
          )}
        </Box>

        <Box sx={{ borderTop: `1px solid ${tc.border}`, bgcolor: tc.surface, px: "16px", pt: "12px", pb: `calc(16px + ${mobileTheme.safe.bottom})`, display: "flex", flexDirection: "column", gap: "8px" }}>
          {tab === "edit" ? (<>
            <Typography sx={{ fontSize: 13, color: tc.textSecondary }}>{Locale.label("mobile.songSheet.chordHint")}</Typography>
            <Box sx={{ display: "flex", gap: "8px", overflowX: "auto", pb: "2px" }}>
              {chords.map((c) => <Box key={c} component="button" type="button" onMouseDown={hold} onClick={() => addChord(c)} data-testid={"editor-chord-" + c} sx={pillSx(true)}>{prettyChord(c)}</Box>)}
            </Box>
            <Box sx={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <TextField size="small" value={other} onChange={(e) => setOther(e.target.value.slice(0, 12))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOther(); } }} label={Locale.label("mobile.songSheet.otherChord")} sx={{ width: 150 }} slotProps={{ htmlInput: { "data-testid": "editor-other", autoCapitalize: "none", autoCorrect: "off" } }} />
              <Button variant="outlined" onClick={addOther} disabled={!other.trim()} data-testid="editor-other-add">{Locale.label("mobile.songSheet.addChord")}</Button>
            </Box>
            <Typography component="h3" sx={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: tc.textSecondary, mt: "4px" }}>{Locale.label("mobile.songSheet.addPart")}</Typography>
            <Box sx={{ display: "flex", gap: "8px", overflowX: "auto" }}>
              {PARTS.map((p) => <Box key={p} component="button" type="button" onMouseDown={hold} onClick={() => addPart(p)} data-testid={"editor-part-" + p} sx={pillSx(false)}>{Locale.label("mobile.songSheet.part" + p)}</Box>)}
            </Box>
          </>) : (<>
            <Typography sx={{ fontSize: 13, color: tc.textSecondary, textAlign: "center" }}>{Locale.label("mobile.songSheet.previewHint")}</Typography>
            <Button variant="contained" size="large" fullWidth onClick={save} disabled={saving} data-testid="editor-save-song">{Locale.label("mobile.songSheet.saveSong")}</Button>
          </>)}
        </Box>
      </Box>
    </Dialog>
  );
};
