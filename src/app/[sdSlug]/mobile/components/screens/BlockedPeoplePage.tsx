"use client";

// Flock & Fund: Blocked people, built from the Figma design (112:560, the row on Me 112:582). Opened from Me as
// /mobile/me?view=blocked. Lists the people I blocked (GET /messaging/blocks); Unblock asks nothing and takes effect
// at once (DELETE /messaging/blocks/:personId). Part of Report and Block for App Review guideline 1.2.
import React from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import type { PersonInterface } from "@churchapps/helpers";
import { mobileTheme } from "../mobileTheme";
import { BackVerb, PageHead, QuietEmpty, personPhoto } from "../kit";
import { ListCard, RoundAvatar, cardSx, headSx, screenSx } from "../ListCard";
import { groupInitials } from "../../helpers/memberGroups";

const tc = mobileTheme.colors;
const L = (key: string) => Locale.label("mobile.moderation." + key);

interface Blocked { personId: string; name?: string; photo?: string; dateCreated?: string }

export const BlockedPeoplePage = ({ backHref }: { backHref: string }) => {
  const [rows, setRows] = React.useState<Blocked[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    setFailed(false);
    try {
      const data: Blocked[] = await ApiHelper.get("/blocks", "MessagingApi");
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setFailed(true);
      setRows([]);
    }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const unblock = async (personId: string) => {
    if (busyId) return;
    setBusyId(personId);
    setError("");
    try {
      await ApiHelper.delete("/blocks/" + encodeURIComponent(personId), "MessagingApi");
      setRows((prev) => (prev || []).filter((r) => r.personId !== personId));
    } catch {
      setError(L("unblockFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const since = (d?: string) => {
    if (!d) return "";
    const date = new Date(d);
    return Number.isNaN(date.getTime()) ? "" : L("blockedOn").replace("{}", date.toLocaleDateString(undefined, { month: "long", day: "numeric" }));
  };

  return (
    <Box data-testid="blocked-people" sx={screenSx}>
      <Box>
        <BackVerb label={Locale.label("mobile.me.backToMe")} href={backHref} />
        <PageHead title={L("blockedTitle")} lede={L("blockedLede")} sx={headSx} />
      </Box>
      {rows === null && <Box sx={{ display: "flex", justifyContent: "center", py: "24px" }}><CircularProgress size={28} sx={{ color: tc.primary }} /></Box>}
      {failed && (
        <Box role="alert" data-testid="blocked-load-failed" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-start" }}>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text }}>{L("blockedLoadFailed")}</Typography>
          <Button variant="outlined" onClick={() => void load()}>{Locale.label("mobile.groups.tryAgain")}</Button>
        </Box>
      )}
      {rows !== null && !failed && rows.length === 0 && (
        <Box data-testid="blocked-none" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{L("blockedNone")}</QuietEmpty></Box>
      )}
      {rows && rows.length > 0 && (
        <ListCard data-testid="blocked-list">
          {rows.map((r) => {
            const name = r.name || L("someone");
            const photo = r.photo ? personPhoto({ id: r.personId, photo: r.photo } as PersonInterface) : "";
            return (
              <Box key={r.personId} data-testid="blocked-row" sx={{ display: "flex", alignItems: "center", gap: "12px", pl: "16px", pr: "12px", py: "10px", minHeight: 60 }}>
                <RoundAvatar src={photo || undefined} initials={groupInitials(name)} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{name}</Typography>
                  {since(r.dateCreated) && <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>{since(r.dateCreated)}</Typography>}
                </Box>
                <Button variant="outlined" size="small" disabled={busyId === r.personId} onClick={() => void unblock(r.personId)} data-testid={`unblock-${r.personId}`} aria-label={L("unblockName").replace("{}", name)} sx={{ minHeight: 44, borderRadius: "999px", px: "16px", flex: "none" }}>
                  {L("unblock")}
                </Button>
              </Box>
            );
          })}
        </ListCard>
      )}
      {error && <Typography role="alert" data-testid="unblock-error" sx={{ px: "12px", py: "8px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{error}</Typography>}
    </Box>
  );
};
