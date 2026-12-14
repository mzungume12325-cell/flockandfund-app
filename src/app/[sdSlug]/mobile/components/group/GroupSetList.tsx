"use client";

// The songs for the group's next plan, in playing order, right on the group page: one tap to the chords and tab.
// Shows nothing for a group whose plan has no songs, so only worship teams see it.
import React from "react";
import { Box, Typography } from "@mui/material";
import { ApiHelper, DateHelper, Locale } from "@churchapps/apphelper";
import type { PlanItemInterface } from "@churchapps/helpers";
import { useQuery } from "@tanstack/react-query";
import { mobileTheme } from "../mobileTheme";
import { PlateSection, Row, RowList, TextLink } from "../kit";

const tc = mobileTheme.colors;

const isSong = (pi: PlanItemInterface) => (pi.itemType === "song" || pi.itemType === "arrangementKey") && !!pi.relatedId;
const flatten = (items: PlanItemInterface[], out: PlanItemInterface[] = []) => {
  items.forEach((pi) => { out.push(pi); if (pi.children?.length) flatten(pi.children, out); });
  return out;
};

export const GroupSetList = ({ planId, planName, date }: { planId?: string; planName?: string; date?: Date }) => {
  const { data: songs = [] } = useQuery<PlanItemInterface[]>({
    queryKey: ["group-set-list", planId],
    queryFn: async () => {
      const items = await ApiHelper.get(`/planItems/plan/${planId}`, "DoingApi");
      return flatten(Array.isArray(items) ? items : []).filter(isSong);
    },
    enabled: !!planId,
    staleTime: 60 * 1000
  });
  if (!planId || songs.length === 0) return null;
  const when = date ? date.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" }) : "";
  return (
    <PlateSection data-testid="group-set-list" title={Locale.label("mobile.group.setList")} action={<TextLink href={`/mobile/setlist/${planId}`}>{Locale.label("mobile.group.openSetList")}</TextLink>}>
      {(planName || when) && <Typography sx={{ mb: "6px", fontSize: 13.5, lineHeight: "19px", color: tc.textSecondary }}>{[planName, when].filter(Boolean).join(" · ")}</Typography>}
      <RowList>
        {songs.map((s, i) => (
          <Row
            key={s.id || `${s.relatedId}-${i}`}
            data-testid="group-set-list-song"
            href={`/mobile/songs/${s.relatedId}?plan=${planId}`}
            leading={(
              <Box aria-hidden sx={{ width: 32, height: 32, flex: "none", borderRadius: "50%", bgcolor: tc.goldBg, color: tc.goldText, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700 }}>{i + 1}</Box>
            )}
            title={s.label || Locale.label("mobile.screenTitles.songs")}
            chevron
          />
        ))}
      </RowList>
    </PlateSection>
  );
};
