"use client";

// Weekly check-in for a group such as the worship team: a member taps "I'm here" once a week, and a leader
// switches the whole thing on or off with one switch. Shows nothing to members while it is off.
import React, { useState } from "react";
import { Box, Button, Icon, Switch, Typography } from "@mui/material";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileTheme } from "../mobileTheme";
import { PlateSection } from "../kit";
import { toHtmlDate } from "./GroupMeetings";

const tc = mobileTheme.colors;

interface Status { enabled: boolean; checkedIn: boolean; count: number }
interface Props { groupId: string; isMember: boolean; canManage: boolean; on: boolean; onChanged?: () => void }

export const GroupWeeklyCheckin = ({ groupId, isMember, canManage, on, onChanged }: Props) => {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [switched, setSwitched] = useState<boolean | null>(null);
  const key = ["group-self-checkin", groupId];

  const { data: status } = useQuery<Status | null>({
    queryKey: key,
    queryFn: async () => {
      try { return await ApiHelper.get(`/visitsessions/self?groupId=${groupId}&date=${toHtmlDate(new Date())}`, "AttendanceApi"); } catch { return null; }
    },
    enabled: !!groupId && isMember
  });

  const enabled = switched ?? status?.enabled ?? on;
  if (!groupId || (!isMember && !canManage) || (!enabled && !canManage)) return null;

  const run = async (work: () => Promise<Status | null | void>) => {
    setBusy(true);
    setFailed(false);
    try {
      const next = await work();
      // A delete hands nothing back, so ask again instead of trusting an empty answer.
      if (next && typeof next === "object" && "checkedIn" in next) queryClient.setQueryData(key, next);
      else await queryClient.invalidateQueries({ queryKey: key });
      onChanged?.();
    } catch { setFailed(true); }
    setBusy(false);
  };

  const flip = (next: boolean) => run(async () => {
    setSwitched(next);
    try {
      await ApiHelper.post(`/groups/${groupId}/selfCheckin`, { enabled: next }, "MembershipApi");
    } catch (e) { setSwitched(!next); throw e; }
  });
  const here = () => run(() => ApiHelper.post("/visitsessions/self", { groupId, date: toHtmlDate(new Date()) }, "AttendanceApi"));
  const undo = () => run(() => ApiHelper.delete(`/visitsessions/self?groupId=${groupId}&date=${toHtmlDate(new Date())}`, "AttendanceApi"));

  const count = status?.count || 0;
  const countLine = count > 0 ? Locale.label("mobile.group.hereThisWeek").replace("{}", String(count)) : "";

  return (
    <PlateSection
      data-testid="group-weekly-checkin"
      title={Locale.label("mobile.group.weeklyCheckin")}
      action={canManage ? (
        <Switch
          checked={enabled}
          disabled={busy}
          onChange={(e) => flip(e.target.checked)}
          slotProps={{ input: { "aria-label": Locale.label("mobile.group.weeklyCheckin"), "data-testid": "group-weekly-checkin-switch" } as React.InputHTMLAttributes<HTMLInputElement> }}
          sx={{ my: "-8px", mr: "-8px" }}
        />
      ) : undefined}
    >
      {!enabled && (
        <Typography sx={{ fontSize: 14.5, lineHeight: "21px", color: tc.textSecondary }}>{Locale.label("mobile.group.weeklyCheckinOff")}</Typography>
      )}
      {enabled && isMember && status?.checkedIn && (
        <Box data-testid="group-weekly-checkin-done" sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Box aria-hidden sx={{ width: 40, height: 40, flex: "none", borderRadius: "50%", bgcolor: tc.goldBg, color: tc.goldText, display: "grid", placeItems: "center" }}>
            <Icon sx={{ fontSize: 24 }}>check</Icon>
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 16, lineHeight: "22px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.group.checkedInThisWeek")}</Typography>
            {countLine && <Typography sx={{ fontSize: 13.5, lineHeight: "19px", color: tc.textSecondary }}>{countLine}</Typography>}
          </Box>
          <Button variant="text" size="small" disabled={busy} onClick={undo} data-testid="group-weekly-checkin-undo" sx={{ flex: "none", minHeight: 36, px: "12px" }}>{Locale.label("mobile.group.undo")}</Button>
        </Box>
      )}
      {enabled && isMember && !status?.checkedIn && (
        <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: 14.5, lineHeight: "21px", color: tc.textSecondary }}>
            {[Locale.label("mobile.group.weeklyCheckinHint"), countLine].filter(Boolean).join(" ")}
          </Typography>
          <Button variant="contained" disabled={busy || !status} onClick={here} data-testid="group-weekly-checkin-here" sx={{ flex: "none" }}>{Locale.label("mobile.group.imHere")}</Button>
        </Box>
      )}
      {enabled && !isMember && (
        <Typography sx={{ fontSize: 14.5, lineHeight: "21px", color: tc.textSecondary }}>{Locale.label("mobile.group.weeklyCheckinOn")}</Typography>
      )}
      {failed && <Typography role="alert" sx={{ mt: "8px", fontSize: 13.5, lineHeight: "19px", color: tc.error }}>{Locale.label("mobile.group.weeklyCheckinFailed")}</Typography>}
    </PlateSection>
  );
};
