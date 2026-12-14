"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import StickyNote2OutlinedIcon from "@mui/icons-material/StickyNote2Outlined";
import { Locale } from "@churchapps/apphelper";
import { SongSheet, prettyChord, type SheetSection } from "@/helpers/SongSheet";
import { mobileTheme } from "../mobileTheme";

const tc = mobileTheme.colors;

// Lyric and chord sizes for Small, Medium, Large and Largest.
export const TEXT_SIZES = [{ lyric: 15, chord: 13 }, { lyric: 17, chord: 15 }, { lyric: 20, chord: 17 }, { lyric: 24, chord: 20 }];

interface SheetProps {
  sections: SheetSection[];
  showChords?: boolean;
  textSize?: number;
  notes?: Record<string, string>;
  onNote?: (anchor: string) => void;
}

// Press and hold (or right-click) without getting in the way of scrolling.
const useLongPress = (onLongPress?: () => void) => {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  React.useEffect(() => clear, []);
  if (!onLongPress) return {};
  return {
    onPointerDown: () => { clear(); timer.current = setTimeout(() => { timer.current = null; onLongPress(); }, 550); },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onPointerMove: (e: React.PointerEvent) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clear(); },
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); clear(); onLongPress(); }
  };
};

const Line = ({ chunks, showChords, size, onLongPress }: { chunks: { chord?: string; text: string }[]; showChords: boolean; size: { lyric: number; chord: number }; onLongPress?: () => void }) => {
  const press = useLongPress(onLongPress);
  const hasWords = chunks.some((c) => c.text.trim());
  if (!showChords && !hasWords) return null;
  return (
    <Box data-testid="chord-line" {...press} sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", rowGap: "4px", userSelect: onLongPress ? "none" : undefined, WebkitTouchCallout: "none" }}>
      {chunks.map((c, i) => (
        <Box key={i} component="span" sx={{ display: "inline-flex", flexDirection: "column" }}>
          {showChords && c.chord && (
            <Box component="span" data-testid="chord" sx={{ fontSize: size.chord, lineHeight: 1.35, fontWeight: 650, color: tc.primary, pr: "8px", whiteSpace: "nowrap" }}>{prettyChord(c.chord)}</Box>
          )}
          {(c.text || !showChords) && <Box component="span" sx={{ fontSize: size.lyric, lineHeight: 1.4, color: tc.text, whiteSpace: "pre" }}>{c.text}</Box>}
        </Box>
      ))}
    </Box>
  );
};

export const NoteCard = ({ text, onClick }: { text: string; onClick?: () => void }) => (
  <Box
    component={onClick ? "button" : "div"}
    type={onClick ? "button" : undefined}
    onClick={onClick}
    data-testid="song-note"
    sx={{ display: "block", width: "100%", textAlign: "left", font: "inherit", border: 0, cursor: onClick ? "pointer" : "default", bgcolor: tc.warningBg, borderRadius: "12px", p: "12px", my: "8px" }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: "4px", color: tc.warning, fontSize: 13, fontWeight: 500 }}>
      <StickyNote2OutlinedIcon sx={{ fontSize: 16 }} />{Locale.label("mobile.songSheet.myNote")}
    </Box>
    <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</Typography>
  </Box>
);

export const ChordSheet = ({ sections, showChords = true, textSize = 1, notes, onNote }: SheetProps) => {
  const size = TEXT_SIZES[Math.max(0, Math.min(TEXT_SIZES.length - 1, textSize))];
  return (
    <Box data-testid="chord-sheet" sx={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {sections.map((s, si) => (
        <Box key={si} component="section">
          {s.label && <Typography component="h3" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: tc.textSecondary, mb: "4px" }}>{s.label}</Typography>}
          {s.kind === "tab" ? (
            <Box component="pre" data-testid="song-tab" sx={{ m: 0, p: "12px", borderRadius: "12px", bgcolor: tc.surfaceVariant, color: tc.text, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: 13, lineHeight: "18px", overflowX: "auto" }}>{s.tab.join("\n")}</Box>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {s.lines.map((l, li) => {
                const anchor = si + ":" + li;
                const note = notes?.[anchor];
                return (
                  <React.Fragment key={li}>
                    <Line chunks={l.chunks} showChords={showChords} size={size} onLongPress={onNote ? () => onNote(anchor) : undefined} />
                    {note && <NoteCard text={note} onClick={onNote ? () => onNote(anchor) : undefined} />}
                  </React.Fragment>
                );
              })}
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
};

// Finger positions for one chord, low E string on the left.
export const ChordDiagram = ({ chord }: { chord: string }) => {
  const shape = SongSheet.shape(chord);
  const x0 = 6, dx = 9.6, y0 = 14, dy = 13;
  return (
    <Box data-testid="chord-diagram" sx={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", px: "4px", py: "8px", minWidth: 66, bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "12px" }}>
      <Box component="span" sx={{ fontSize: 15, fontWeight: 650, color: tc.text }}>{prettyChord(chord)}</Box>
      {shape ? (
        <svg width="60" height="70" viewBox="0 0 60 70" role="img" aria-label={Locale.label("mobile.songSheet.diagramFor").replace("{}", prettyChord(chord))}>
          {shape.baseFret === 1
            ? <rect x={x0} y={y0 - 3} width={5 * dx + 1} height={3} fill={tc.text} />
            : <text x={x0 + 5 * dx + 4} y={y0 + 9} fontSize="8" fill={tc.textSecondary}>{shape.baseFret}</text>}
          {[0, 1, 2, 3, 4].map((j) => <rect key={"f" + j} x={x0} y={y0 + j * dy} width={5 * dx + 1} height={1} fill={tc.control} />)}
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={"s" + i} x={x0 + i * dx} y={y0} width={1} height={4 * dy} fill={tc.control} />)}
          {shape.frets.map((f, i) => {
            const cx = x0 + i * dx + 0.5;
            if (f > 0) return <circle key={i} cx={cx} cy={y0 + (f - shape.baseFret + 0.5) * dy} r={4} fill={tc.primary} />;
            if (f === 0) return <circle key={i} cx={cx} cy={5} r={2.5} fill="none" stroke={tc.textSecondary} strokeWidth={1} />;
            return <path key={i} d={`M${cx - 2.5} 2.5l5 5m0-5l-5 5`} stroke={tc.textSecondary} strokeWidth={1} />;
          })}
        </svg>
      ) : (
        <Box sx={{ width: 60, height: 70, display: "grid", placeItems: "center", fontSize: 12, color: tc.textSecondary, textAlign: "center" }}>{Locale.label("mobile.songSheet.noDiagram")}</Box>
      )}
    </Box>
  );
};
