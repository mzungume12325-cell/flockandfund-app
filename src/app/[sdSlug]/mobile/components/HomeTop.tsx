"use client";

// The top of the member Home screen (Figma: Mobile app (iOS) > Home): what is next, the four things
// people open most, and their giving this year.
import React from "react";
import Link from "next/link";
import { Box, Button, Icon, Typography } from "@mui/material";
import type { LinkInterface } from "@churchapps/helpers";
import { CurrencyHelper, DateHelper } from "@churchapps/helpers";
import { Locale } from "@churchapps/apphelper";
import { mobileTheme, linkTypeToIcon } from "./mobileTheme";
import { linkId, linkTarget, openExternal } from "../helpers/dashboardLinks";
import type { HomeUpcomingEvent } from "./HomeTeasers";

const tc = mobileTheme.colors;
const DAY = 24 * 60 * 60 * 1000;

// "Today", "Tomorrow", "This Sunday" for the coming week; the plain date after that.
export const whenLabel = (date: Date, now = new Date()): string => {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(date) - start(now)) / DAY);
  if (days <= 0) return Locale.label("mobile.dashboard.today");
  if (days === 1) return Locale.label("mobile.dashboard.tomorrow");
  if (days < 7) return Locale.label("mobile.dashboard.thisDay").replace("{}", date.toLocaleDateString(DateHelper.locale, { weekday: "long" }));
  return date.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" });
};

export const NextUpHero = ({ event, checkinHref }: { event?: HomeUpcomingEvent; checkinHref?: string }) => {
  if (!event && !checkinHref) return null;
  const time = event ? event.date.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" }) : "";
  return (
    <Box data-testid="home-next-up" sx={{ mx: { xs: "16px", md: 0 }, p: "20px", borderRadius: "20px", bgcolor: tc.primary, color: tc.onPrimary }}>
      <Typography sx={{ fontSize: 12, lineHeight: "18px", fontWeight: 650, letterSpacing: "0.07em", textTransform: "uppercase", color: tc.gold }}>
        {event ? whenLabel(event.date) : Locale.label("mobile.screenTitles.checkin")}
      </Typography>
      <Typography component="h2" sx={{ mt: "4px", fontFamily: mobileTheme.fonts.serif, fontWeight: 600, fontSize: 26, lineHeight: "32px", color: "inherit", overflowWrap: "anywhere" }}>
        {event ? event.title : Locale.label("mobile.dashboard.checkInFamily")}
      </Typography>
      {event && <Typography sx={{ mt: "4px", fontSize: 15, lineHeight: "22px", color: "inherit", opacity: 0.86 }}>{time}</Typography>}
      <Box sx={{ mt: "16px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
        {checkinHref && (
          <Button component={Link} href={checkinHref} data-testid="home-check-in" sx={{ bgcolor: tc.gold, color: "#1A1917", "&:hover": { bgcolor: tc.gold } }}>
            {Locale.label("mobile.dashboard.checkInFamily")}
          </Button>
        )}
        {event && (
          <Button component={Link} href={event.href} sx={checkinHref
            ? { color: "inherit", border: "1px solid currentColor", opacity: 0.9 }
            : { bgcolor: tc.gold, color: "#1A1917", "&:hover": { bgcolor: tc.gold } }}>
            {Locale.label("mobile.dashboard.seeDetails")}
          </Button>
        )}
      </Box>
    </Box>
  );
};

// The church's own tabs, in this order of how often members reach for them. Four fit a phone.
const SHORTCUT_ORDER = [
  "donation", "groups", "sermons", "checkin", "bible", "stream", "directory", "plans", "songs", "registrations", "volunteer", "lessons"
];
export const MAX_SHORTCUTS = 4;

export const pickShortcuts = (links: LinkInterface[]): LinkInterface[] => {
  const picked: LinkInterface[] = [];
  SHORTCUT_ORDER.forEach((type) => {
    const l = links.find((x) => x.linkType === type && linkTarget(x));
    if (l && picked.length < MAX_SHORTCUTS) picked.push(l);
  });
  return picked;
};

export const Shortcuts = ({ links }: { links: LinkInterface[] }) => {
  // Fewer than two is not a row worth drawing; those links stay in the list below.
  if (links.length < 2) return null;
  return (
    <Box data-testid="home-shortcuts" sx={{ mx: { xs: "16px", md: 0 }, display: "grid", gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))`, gap: "8px" }}>
      {links.map((l) => {
        const target = linkTarget(l)!;
        const nav = target.external ? { component: "button" as const, type: "button" as const, onClick: () => openExternal(target.href) } : { component: Link, href: target.href };
        return (
          <Box
            key={linkId(l)}
            {...nav}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              minHeight: 84,
              px: "4px",
              py: "10px",
              bgcolor: tc.surface,
              border: `1px solid ${tc.border}`,
              borderRadius: "16px",
              color: tc.text,
              textDecoration: "none",
              cursor: "pointer",
              fontFamily: "inherit",
              "&:active": { transform: "scale(0.97)" },
              transition: "transform 120ms ease",
              "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 }
            }}
          >
            <Box sx={{ width: 40, height: 40, borderRadius: "50%", bgcolor: tc.chip, color: tc.primary, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon sx={{ fontSize: 22 }} aria-hidden>{linkTypeToIcon(l.linkType, l.icon)}</Icon>
            </Box>
            <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: "inherit", textAlign: "center", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.text}</Typography>
          </Box>
        );
      })}
    </Box>
  );
};

export const GivingStrip = ({ summary, canGive = true }: { summary?: { year: number; total: number; currency: string }; canGive?: boolean }) => (
  <Box data-testid="home-giving-strip" sx={{ mx: { xs: "16px", md: 0 }, px: "16px", py: "14px", borderRadius: "16px", bgcolor: tc.goldBg, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
    <Box component={Link} href="/mobile/donate?view=history" data-testid="home-giving-total" sx={{ textDecoration: "none", color: tc.text, minWidth: 0 }}>
      <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>
        {Locale.label("mobile.dashboard.yourGivingIn").replace("{}", String(summary?.year || new Date().getFullYear()))}
      </Typography>
      <Typography sx={{ fontSize: 22, lineHeight: "28px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {summary ? CurrencyHelper.formatCurrencyWithLocale(summary.total || 0, summary.currency) : " "}
      </Typography>
    </Box>
    {canGive && <Button variant="contained" component={Link} href="/mobile/donate?view=give">{Locale.label("mobile.giving.give")}</Button>}
  </Box>
);

// Month over day, as on a wall calendar. Stands where an event has no picture.
export const DateBlock = ({ date }: { date: Date }) => (
  <Box aria-hidden sx={{ width: 48, height: 48, flexShrink: 0, borderRadius: "12px", bgcolor: tc.goldBg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
    <Typography sx={{ fontSize: 11, lineHeight: "14px", fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: tc.goldText }}>{date.toLocaleDateString(DateHelper.locale, { month: "short" })}</Typography>
    <Typography sx={{ fontSize: 17, lineHeight: "20px", fontWeight: 700, color: tc.text }}>{date.getDate()}</Typography>
  </Box>
);
