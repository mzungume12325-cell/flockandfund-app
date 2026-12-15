"use client";

// Flock & Fund: the "Texts from <church>" card at the top of Notification settings (Figma "Texting consent"
// page: not agreed 157:138, agreed 157:273, replied STOP 157:414, confirmation sheet 157:551).
// The church may only text people who tick this box (or told staff yes, or texted START), so it saves at once,
// apart from the page's Save changes. The server keeps the old "Text messages" preference in step with it.
import React, { useState } from "react";
import Link from "next/link";
import { Box, Button, Checkbox, CircularProgress, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { ApiHelper, DateHelper, Locale } from "@churchapps/apphelper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileTheme } from "./mobileTheme";
import { Sheet } from "./kit";
import { ListCard, ListSection, Notice } from "./ListCard";

const tc = mobileTheme.colors;

export interface TextsConsent {
  mobilePhone?: string;
  agreed?: boolean;
  agreedDate?: string | null;
  source?: string | null;
  optedOut?: boolean;
  churchCanText?: boolean;
  churchNumber?: string | null;
}

/** (618) 555-0123 for US numbers, anything else as typed. */
export const phoneWords = (raw?: string | null) => {
  const digits = (raw || "").replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : (raw || "").trim();
};

const label = (key: string, value?: string) => {
  const words = Locale.label("mobile.textsConsent." + key);
  return value === undefined ? words : words.replace("{}", value);
};

export const TextsConsentCard = ({ churchName, personId, onAgreedChange }: { churchName: string; personId?: string; onAgreedChange?: (agreed: boolean) => void }) => {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<{ sent: boolean } | null>(null);

  const { data: consent, isLoading } = useQuery<TextsConsent>({
    queryKey: ["textsConsent", personId],
    queryFn: () => ApiHelper.get("/texting/consent", "MessagingApi"),
    enabled: !!personId,
    // A STOP or START text can change this at any moment, so always check when the screen opens.
    staleTime: 0,
    refetchOnMount: "always"
  });

  if (!personId || isLoading || !consent) return null;
  // Nothing to agree to until the church has a texting number.
  if (!consent.churchCanText) return null;

  const phone = phoneWords(consent.mobilePhone);
  const stopped = !!consent.optedOut;
  const agreed = !!consent.agreed && !stopped;

  const change = async (agree: boolean) => {
    if (saving) return;
    setSaving(true);
    setError("");
    // Tick (or untick) straight away; put it back if the save fails.
    const before = consent;
    queryClient.setQueryData(["textsConsent", personId], { ...consent, agreed: agree });
    try {
      const result: TextsConsent & { confirmationSent?: boolean; error?: string } = await ApiHelper.post("/texting/consent", { agree }, "MessagingApi");
      if (result?.error) throw new Error(result.error);
      queryClient.setQueryData(["textsConsent", personId], result);
      onAgreedChange?.(agree);
      if (agree) setSheet({ sent: !!result.confirmationSent });
    } catch {
      queryClient.setQueryData(["textsConsent", personId], before);
      setError(label("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const agreedDay = consent.agreedDate ? DateHelper.prettyDate(new Date(consent.agreedDate)) : "";

  return (
    <ListSection title={label("section")} testId="texts-consent">
      <ListCard sx={{ p: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
        <Typography component="h3" sx={{ fontWeight: 700, fontSize: 17, color: tc.text }}>{label("title", churchName)}</Typography>

        {phone ? (
          <Box component="label" sx={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: stopped || saving ? "default" : "pointer" }}>
            <Checkbox
              checked={agreed}
              disabled={stopped}
              onChange={(e) => change(e.target.checked)}
              inputProps={{ "aria-describedby": "texts-consent-terms" }}
              data-testid="texts-consent-box"
              sx={{ p: "2px", mt: "-1px" }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, fontSize: 15.5, lineHeight: "21px", color: stopped ? tc.textSecondary : tc.text }}>{label("agree")}</Typography>
              <Typography component="span" sx={{ fontSize: 14, color: tc.textSecondary }}>
                {label("to", phone)}{" "}
                <Box component={Link} href="/mobile/profileEdit" data-testid="texts-consent-change" sx={{ color: tc.primary, fontWeight: 600, textDecoration: "none", "&:focus-visible": { outline: `2px solid ${tc.primary}` } }}>{label("change")}</Box>
              </Typography>
            </Box>
            {saving && <CircularProgress size={18} sx={{ ml: "auto", flexShrink: 0 }} aria-label={label("saving")} />}
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
            <Typography sx={{ fontSize: 15, color: tc.text }}>{label("noPhone")}</Typography>
            <Button variant="outlined" component={Link} href="/mobile/profileEdit" data-testid="texts-consent-add-phone">{label("addPhone")}</Button>
          </Box>
        )}

        {agreed && agreedDay && (
          <Box data-testid="texts-consent-agreed" sx={{ display: "flex", alignItems: "center", gap: "6px", bgcolor: tc.successBg, color: tc.success, borderRadius: "8px", px: "10px", py: "6px", fontSize: 14, fontWeight: 600 }}>
            <CheckIcon sx={{ fontSize: 16 }} aria-hidden />
            {label("agreedOn", agreedDay)}
          </Box>
        )}

        {stopped && (
          <Box data-testid="texts-consent-stopped" sx={{ bgcolor: tc.warningBg, color: tc.text, borderRadius: "8px", px: "10px", py: "8px", fontSize: 14, lineHeight: "20px" }}>
            {consent.churchNumber ? label("stopped", phoneWords(consent.churchNumber)) : label("stoppedNoNumber")}
          </Box>
        )}

        {error && <Notice tone="error" testId="texts-consent-error">{error}</Notice>}

        <Typography id="texts-consent-terms" sx={{ fontSize: 13.5, lineHeight: "19px", color: tc.textSecondary }}>{label("terms")}</Typography>
      </ListCard>

      <Sheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        title={label("sheetTitle")}
        actions={<Button variant="contained" fullWidth onClick={() => setSheet(null)} data-testid="texts-consent-done">{label("done")}</Button>}
      >
        <Box data-testid="texts-consent-sheet" sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {sheet?.sent && <Typography sx={{ color: tc.text }}>{label("sheetSent", phone)}</Typography>}
          <Typography sx={{ fontSize: 14, color: tc.textSecondary }}>{label("terms")}</Typography>
        </Box>
      </Sheet>
    </ListSection>
  );
};
