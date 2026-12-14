"use client";

import React from "react";
import { Box, Button, IconButton, Switch, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { Locale } from "@churchapps/apphelper";
import { SongSheet, prettyChord } from "@/helpers/SongSheet";
import type { SongDisplay } from "@/helpers/SongStore";
import { mobileTheme } from "../mobileTheme";
import { Eyebrow, Sheet, TextLink } from "../kit";

const tc = mobileTheme.colors;
export const MAX_CAPO = 9;

const caption = { fontSize: 13, lineHeight: "18px", color: tc.textSecondary } as const;

export const RoundButton = ({ label, onClick, disabled, children, filled, size = 44, testId }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; filled?: boolean; size?: number; testId?: string }) => (
  <IconButton
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
    data-testid={testId}
    sx={{
      width: size,
      height: size,
      flex: "none",
      bgcolor: filled ? tc.primary : tc.surface,
      color: filled ? tc.onPrimary : tc.text,
      border: filled ? 0 : `1px solid ${tc.border}`,
      "&:hover": { bgcolor: filled ? tc.primary : tc.surfaceVariant },
      "&.Mui-disabled": { color: tc.disabled }
    }}
  >
    {children}
  </IconButton>
);

interface KeyCapoProps {
  open: boolean;
  onClose: () => void;
  teamKeyIndex: number;
  minor: boolean;
  keyIndex: number;
  capo: number;
  onChange: (keyIndex: number, capo: number) => void;
}

export const KeyCapoSheet = ({ open, onClose, teamKeyIndex, minor, keyIndex, capo, onChange }: KeyCapoProps) => {
  const steps = ((keyIndex - teamKeyIndex) % 12 + 12) % 12;
  const teamKey = prettyChord(SongSheet.keyName(teamKeyIndex, minor));
  const nowKey = prettyChord(SongSheet.keyName(keyIndex, minor));
  const shapes = prettyChord(SongSheet.keyName(SongSheet.shapesKeyIndex(keyIndex, capo), minor));
  const keyLine = steps === 0
    ? Locale.label("mobile.songSheet.keySame").replace("{}", teamKey)
    : Locale.label("mobile.songSheet.keyMoved").replace("{team}", teamKey).replace("{now}", nowKey);
  return (
    <Sheet open={open} onClose={onClose} title={Locale.label("mobile.songSheet.keyAndCapo")} actions={<Button variant="contained" fullWidth onClick={onClose} data-testid="key-capo-done">{Locale.label("mobile.songSheet.done")}</Button>}>
      <Box sx={{ mb: "8px" }}><Eyebrow component="h3">{Locale.label("mobile.songSheet.key")}</Eyebrow></Box>
      <Box role="group" aria-label={Locale.label("mobile.songSheet.key")} sx={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "8px" }}>
        {Array.from({ length: 12 }, (_, i) => {
          const on = i === keyIndex;
          const team = i === teamKeyIndex;
          return (
            <Box
              key={i}
              component="button"
              type="button"
              aria-pressed={on}
              data-testid={"key-" + SongSheet.keyName(i, minor)}
              onClick={() => onChange(i, capo)}
              sx={{ height: 44, borderRadius: "12px", font: "inherit", fontSize: 15, fontWeight: 650, cursor: "pointer", border: `1px solid ${on ? tc.primary : team ? tc.primary : tc.border}`, bgcolor: on ? tc.primary : tc.surface, color: on ? tc.onPrimary : tc.text }}
            >
              {prettyChord(SongSheet.keyName(i, minor))}
            </Box>
          );
        })}
      </Box>
      <Typography sx={{ ...caption, mt: "8px" }} data-testid="key-line">{keyLine}</Typography>

      <Box sx={{ mt: "16px", mb: "8px" }}><Eyebrow component="h3">{Locale.label("mobile.songSheet.capo")}</Eyebrow></Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: "8px", p: "8px", bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px" }}>
        <RoundButton label={Locale.label("mobile.songSheet.capoDown")} onClick={() => onChange(keyIndex, capo - 1)} disabled={capo <= 0} testId="capo-down"><RemoveIcon /></RoundButton>
        <Typography data-testid="capo-value" sx={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: 650, color: tc.text }}>
          {capo === 0 ? Locale.label("mobile.songSheet.capoOff") : Locale.label("mobile.songSheet.capoFret").replace("{}", String(capo))}
        </Typography>
        <RoundButton label={Locale.label("mobile.songSheet.capoUp")} onClick={() => onChange(keyIndex, capo + 1)} disabled={capo >= MAX_CAPO} testId="capo-up"><AddIcon /></RoundButton>
      </Box>
      <Typography sx={{ ...caption, mt: "8px" }} data-testid="capo-line">
        {capo === 0 ? Locale.label("mobile.songSheet.capoHelp") : Locale.label("mobile.songSheet.capoShapes").replace("{fret}", String(capo)).replace("{key}", shapes)}
      </Typography>

      <Typography sx={{ ...caption, mt: "16px" }}>{Locale.label("mobile.songSheet.justYou").replace("{}", teamKey)}</Typography>
      {(steps !== 0 || capo !== 0) && (
        <TextLink onClick={() => onChange(teamKeyIndex, 0)} data-testid="key-reset" sx={{ mt: "4px" }}>{Locale.label("mobile.songSheet.backToTeamKey").replace("{}", teamKey)}</TextLink>
      )}
    </Sheet>
  );
};

const ToggleRow = ({ title, help, checked, onChange, testId }: { title: string; help: string; checked: boolean; onChange: (v: boolean) => void; testId: string }) => {
  const id = React.useId();
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "12px", p: "12px", "& + &": { borderTop: `1px solid ${tc.border}` } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography id={id} sx={{ fontSize: 15, lineHeight: "21px", fontWeight: 650, color: tc.text }}>{title}</Typography>
        <Typography sx={caption}>{help}</Typography>
      </Box>
      <Switch checked={checked} onChange={(e) => onChange(e.target.checked)} slotProps={{ input: { "aria-labelledby": id } }} data-testid={testId} />
    </Box>
  );
};

interface DisplayProps {
  open: boolean;
  onClose: () => void;
  display: SongDisplay;
  onChange: (d: SongDisplay) => void;
  stage: boolean;
  onStage: (on: boolean) => void;
}

export const DisplaySheet = ({ open, onClose, display, onChange, stage, onStage }: DisplayProps) => {
  const sizes = [Locale.label("mobile.songSheet.sizeSmall"), Locale.label("mobile.songSheet.sizeMedium"), Locale.label("mobile.songSheet.sizeLarge"), Locale.label("mobile.songSheet.sizeLargest")];
  return (
    <Sheet open={open} onClose={onClose} title={Locale.label("mobile.songSheet.display")} actions={<Button variant="contained" fullWidth onClick={onClose} data-testid="display-done">{Locale.label("mobile.songSheet.done")}</Button>}>
      <Box sx={{ mb: "8px" }}><Eyebrow component="h3">{Locale.label("mobile.songSheet.textSize")}</Eyebrow></Box>
      <Box role="group" aria-label={Locale.label("mobile.songSheet.textSize")} sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px", p: "4px", borderRadius: "12px", bgcolor: tc.surfaceVariant }}>
        {sizes.map((label, i) => {
          const on = display.textSize === i;
          return (
            <Box key={i} component="button" type="button" aria-pressed={on} data-testid={"text-size-" + i} onClick={() => onChange({ ...display, textSize: i })} sx={{ height: 38, border: 0, borderRadius: "8px", font: "inherit", fontSize: 14, fontWeight: 650, cursor: "pointer", bgcolor: on ? tc.surface : "transparent", color: on ? tc.primary : tc.textSecondary }}>
              {label}
            </Box>
          );
        })}
      </Box>
      <Box sx={{ mt: "16px", bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px" }}>
        <ToggleRow title={Locale.label("mobile.songSheet.showChords")} help={Locale.label("mobile.songSheet.showChordsHelp")} checked={display.showChords} onChange={(v) => onChange({ ...display, showChords: v })} testId="toggle-chords" />
        <ToggleRow title={Locale.label("mobile.songSheet.diagrams")} help={Locale.label("mobile.songSheet.diagramsHelp")} checked={display.diagrams} onChange={(v) => onChange({ ...display, diagrams: v })} testId="toggle-diagrams" />
        <ToggleRow title={Locale.label("mobile.songSheet.stageMode")} help={Locale.label("mobile.songSheet.stageModeHelp")} checked={stage} onChange={(v) => { onStage(v); if (v) onClose(); }} testId="toggle-stage" />
        <ToggleRow title={Locale.label("mobile.songSheet.keepAwake")} help={Locale.label("mobile.songSheet.keepAwakeHelp")} checked={display.keepAwake} onChange={(v) => onChange({ ...display, keepAwake: v })} testId="toggle-awake" />
      </Box>
    </Sheet>
  );
};

export const NoteSheet = ({ open, onClose, value, onSave }: { open: boolean; onClose: () => void; value: string; onSave: (text: string) => void }) => {
  const [text, setText] = React.useState(value);
  React.useEffect(() => { if (open) setText(value); }, [open, value]);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={Locale.label("mobile.songSheet.noteTitle")}
      actions={<>
        {value && <Button color="error" onClick={() => onSave("")} data-testid="note-delete">{Locale.label("mobile.songSheet.noteDelete")}</Button>}
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" onClick={() => onSave(text.trim())} data-testid="note-save">{Locale.label("mobile.songSheet.noteSave")}</Button>
      </>}
    >
      <TextField
        autoFocus
        multiline
        minRows={3}
        fullWidth
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 500))}
        label={Locale.label("mobile.songSheet.noteLabel")}
        helperText={Locale.label("mobile.songSheet.noteHelp")}
        slotProps={{ htmlInput: { "data-testid": "note-input" } }}
      />
    </Sheet>
  );
};
