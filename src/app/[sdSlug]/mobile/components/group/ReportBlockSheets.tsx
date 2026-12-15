"use client";

// Flock & Fund: Report and Block for member messages, built from the Figma design (report 112:321, sent 112:411,
// block 112:481). App Review guideline 1.2 asks for both in any app where people post to each other. A report goes to
// the church's staff (POST /messaging/reports); a block hides that person's messages from me everywhere and stops
// private messages between us (POST /messaging/blocks). The other person is never told.
import React from "react";
import { Box, Button, CircularProgress, InputBase, Typography } from "@mui/material";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { mobileTheme } from "../mobileTheme";
import { Sheet } from "../kit";
import { NOTE_LIMIT, REPORT_REASONS, blockLabel, reportBody, type ReportReason } from "../../helpers/memberModeration";

const tc = mobileTheme.colors;
const L = (key: string) => Locale.label("mobile.moderation." + key);

export interface ReportTarget {
  messageId: string;
  personId: string;
  name?: string;
  content?: string;
  when?: string;
}

const quoteSx = { bgcolor: tc.neutralBg, borderRadius: "12px", px: "14px", py: "10px", display: "flex", flexDirection: "column", gap: "2px" } as const;
const smallSx = { fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary } as const;
const bodySx = { fontSize: 15, lineHeight: "22px", color: tc.text } as const;
const fullButton = { minHeight: 48, borderRadius: "999px", width: "100%" } as const;

const reasonLabel = (r: ReportReason) => L("reason_" + r);

export const ReportSheet = ({ target, onClose, onBlock }: { target: ReportTarget | null; onClose: () => void; onBlock: (t: ReportTarget) => void }) => {
  const [reason, setReason] = React.useState<ReportReason | null>(null);
  const [note, setNote] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState("");
  const sendingRef = React.useRef(false);

  React.useEffect(() => {
    if (!target) return;
    setReason(null); setNote(""); setSent(false); setError(""); setSending(false); sendingRef.current = false;
  }, [target?.messageId]);

  const send = async () => {
    if (!target || !reason || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError("");
    try {
      await ApiHelper.post("/reports", reportBody(target.messageId, reason, note), "MessagingApi");
      setSent(true);
    } catch {
      setError(L("reportFailed"));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const name = target?.name || "";
  if (sent) {
    return (
      <Sheet
        open={!!target}
        onClose={onClose}
        title={L("sentTitle")}
        maxWidth="xs"
        actions={(
          <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
            {target && <Button variant="contained" color="error" sx={fullButton} onClick={() => onBlock(target)} data-testid="report-sent-block">{blockLabel(name, L("blockName"), L("block"))}</Button>}
            <Button variant="outlined" sx={fullButton} onClick={onClose} data-testid="report-sent-done">{L("done")}</Button>
          </Box>
        )}
      >
        <Box data-testid="report-sent" sx={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <Typography sx={{ ...bodySx, color: tc.textSecondary }}>{L("sentBody")}</Typography>
          <Typography sx={bodySx}>{name ? L("sentAlsoBlockName").replace("{}", name) : L("sentAlsoBlock")}</Typography>
        </Box>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      title={L("reportTitle")}
      maxWidth="xs"
      actions={(
        <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
          <Button variant="contained" sx={fullButton} disabled={!reason || sending} onClick={send} data-testid="report-send">
            {sending ? <CircularProgress size={20} sx={{ color: "inherit" }} /> : L("sendReport")}
          </Button>
          <Button variant="outlined" sx={fullButton} onClick={onClose} data-testid="report-cancel">{L("cancel")}</Button>
        </Box>
      )}
    >
      <Box data-testid="report-sheet" sx={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {target?.content && (
          <Box sx={quoteSx} data-testid="report-quote">
            <Typography sx={smallSx}>{[name, target.when].filter(Boolean).join(" · ")}</Typography>
            <Typography sx={{ ...bodySx, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{target.content}</Typography>
          </Box>
        )}
        <Typography component="h3" id="report-reasons" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.textSecondary, m: 0 }}>{L("whatsWrong")}</Typography>
        <Box role="radiogroup" aria-labelledby="report-reasons" sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {REPORT_REASONS.map((r) => {
            const on = reason === r;
            return (
              <Box
                key={r}
                component="button"
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setReason(r)}
                data-testid={`report-reason-${r}`}
                sx={{ display: "flex", alignItems: "center", gap: "12px", minHeight: 48, px: "14px", py: "10px", textAlign: "left", font: "inherit", cursor: "pointer", borderRadius: "12px", bgcolor: on ? tc.chip : tc.surface, border: `1px solid ${on ? tc.primary : tc.border}`, color: tc.text, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}
              >
                <Box aria-hidden sx={{ width: 20, height: 20, flex: "none", borderRadius: "50%", boxSizing: "border-box", border: on ? `6px solid ${tc.primary}` : `1.5px solid ${tc.textSecondary}`, bgcolor: tc.surface }} />
                <Typography component="span" sx={{ ...bodySx, fontWeight: on ? 600 : 400 }}>{reasonLabel(r)}</Typography>
              </Box>
            );
          })}
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <Typography component="label" htmlFor="report-note" sx={smallSx}>{L("noteLabel")}</Typography>
          <InputBase
            id="report-note"
            multiline
            minRows={2}
            maxRows={5}
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, NOTE_LIMIT))}
            inputProps={{ "data-testid": "report-note", maxLength: NOTE_LIMIT }}
            sx={{ px: "14px", py: "10px", borderRadius: "12px", bgcolor: tc.background, border: `1px solid ${tc.border}`, fontSize: 16, lineHeight: "22px", color: tc.text, "&.Mui-focused": { borderColor: tc.primary } }}
          />
        </Box>
        <Typography sx={smallSx}>{name ? L("whoSeesName").replace("{}", name) : L("whoSees")}</Typography>
        {error && <Typography role="alert" data-testid="report-error" sx={{ px: "12px", py: "8px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{error}</Typography>}
      </Box>
    </Sheet>
  );
};

export const BlockSheet = ({ target, onClose, onBlocked }: { target: { personId: string; name?: string } | null; onClose: () => void; onBlocked: (personId: string) => void }) => {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const busyRef = React.useRef(false);
  React.useEffect(() => { setError(""); setBusy(false); busyRef.current = false; }, [target?.personId]);
  const name = target?.name || "";
  const first = name || L("thisPerson");

  const block = async () => {
    if (!target || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await ApiHelper.post("/blocks", { personId: target.personId }, "MessagingApi");
      onBlocked(target.personId);
    } catch {
      setError(L("blockFailed"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      title={name ? L("blockTitleName").replace("{}", name) : L("blockTitle")}
      maxWidth="xs"
      actions={(
        <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
          <Button variant="contained" color="error" sx={fullButton} disabled={busy} onClick={block} data-testid="block-confirm">
            {busy ? <CircularProgress size={20} sx={{ color: "inherit" }} /> : L("block")}
          </Button>
          <Button variant="outlined" sx={fullButton} onClick={onClose} data-testid="block-cancel">{L("cancel")}</Button>
        </Box>
      )}
    >
      <Box data-testid="block-sheet" sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <Box component="ul" sx={{ m: 0, pl: "20px", display: "flex", flexDirection: "column", gap: "8px" }}>
          {[L("blockPoint1"), L("blockPoint2"), L("blockPoint3")].map((t) => (
            <Typography key={t} component="li" sx={bodySx}>{t.replace("{}", first)}</Typography>
          ))}
        </Box>
        <Typography sx={smallSx}>{L("danger")}</Typography>
        {error && <Typography role="alert" data-testid="block-error" sx={{ px: "12px", py: "8px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{error}</Typography>}
      </Box>
    </Sheet>
  );
};
