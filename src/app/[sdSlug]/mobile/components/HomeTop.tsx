"use client";

// The top of the member Home screen (Figma: Mobile app (iOS) > Home): what is next, and the four things
// people open most.
import React from "react";
import Link from "next/link";
import { Box, Button, Icon, IconButton, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { LinkInterface } from "@churchapps/helpers";
import { DateHelper } from "@churchapps/helpers";
import { Locale } from "@churchapps/apphelper";
import { InstallPromptHelper } from "@/helpers/InstallPromptHelper";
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

// A way to give, always on Home. No totals here (Luca, 2026-12-14): what someone has given is not the point of this screen.
export const GiveStrip = ({ churchName }: { churchName?: string }) => (
  <Box data-testid="home-give-strip" sx={{ mx: { xs: "16px", md: 0 }, pl: "16px", pr: "12px", py: "12px", borderRadius: "16px", bgcolor: tc.goldBg, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
    <Typography sx={{ fontSize: 15, lineHeight: "21px", fontWeight: 500, color: tc.text, minWidth: 0 }}>
      {churchName ? Locale.label("mobile.dashboard.giveTo").replace("{}", churchName) : Locale.label("mobile.giving.give")}
    </Typography>
    <Button variant="contained" component={Link} href="/mobile/donate?view=give" data-testid="home-give" sx={{ flex: "none" }}>{Locale.label("mobile.giving.give")}</Button>
  </Box>
);

const INSTALL_DISMISSED_KEY = "ff-install-banner-dismissed";
const INSTALL_QUIET_DAYS = 30;

const runningAsApp = () => typeof window !== "undefined"
  && (window.matchMedia?.("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

// "Get the app" (Figma: Home 85:10). Shown in the browser only, until it is installed or set aside for a month.
// Where the browser offers a one-tap install (Android Chrome) the button uses it; elsewhere it opens the steps.
export const InstallBanner = ({ churchName }: { churchName?: string }) => {
  const [show, setShow] = React.useState(false);
  const [canPrompt, setCanPrompt] = React.useState(false);

  React.useEffect(() => {
    if (runningAsApp()) return;
    const dismissedAt = Number(window.localStorage.getItem(INSTALL_DISMISSED_KEY) || 0);
    if (Date.now() - dismissedAt < INSTALL_QUIET_DAYS * 86400000) return;
    setShow(true);
    InstallPromptHelper.start();
    return InstallPromptHelper.subscribe((state) => {
      setCanPrompt(!!state.deferred);
      if (state.installed) setShow(false);
    });
  }, []);

  if (!show) return null;

  const dismiss = () => {
    window.localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now()));
    setShow(false);
  };
  const install = async () => {
    const { deferred } = InstallPromptHelper.getState();
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    InstallPromptHelper.clearDeferredPrompt();
    if (choice.outcome === "accepted") setShow(false);
  };

  return (
    <Box data-testid="home-install-banner" sx={{ mx: { xs: "16px", md: 0 }, pl: "16px", pr: "6px", py: "12px", borderRadius: "16px", bgcolor: tc.surface, border: `1px solid ${tc.border}`, display: "flex", alignItems: "center", gap: "8px" }}>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontSize: 15, lineHeight: "21px", fontWeight: 600, color: tc.text }}>
          {churchName ? Locale.label("mobile.dashboard.getTheAppOf").replace("{}", churchName) : Locale.label("mobile.dashboard.getTheApp")}
        </Typography>
        <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>{Locale.label("mobile.dashboard.getTheAppWhy")}</Typography>
      </Box>
      {canPrompt
        ? <Button variant="contained" onClick={install} data-testid="home-install" sx={{ flex: "none" }}>{Locale.label("mobile.dashboard.install")}</Button>
        : <Button variant="contained" component={Link} href="/mobile/install" data-testid="home-install" sx={{ flex: "none" }}>{Locale.label("mobile.dashboard.install")}</Button>}
      <IconButton aria-label={Locale.label("mobile.dashboard.notNow")} onClick={dismiss} data-testid="home-install-dismiss" sx={{ flex: "none", width: 44, height: 44, color: tc.textSecondary }}>
        <CloseIcon sx={{ fontSize: 20 }} />
      </IconButton>
    </Box>
  );
};

// Month over day, as on a wall calendar. Stands where an event has no picture.
export const DateBlock = ({ date }: { date: Date }) => (
  <Box aria-hidden sx={{ width: 48, height: 48, flexShrink: 0, borderRadius: "12px", bgcolor: tc.goldBg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
    <Typography sx={{ fontSize: 11, lineHeight: "14px", fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: tc.goldText }}>{date.toLocaleDateString(DateHelper.locale, { month: "short" })}</Typography>
    <Typography sx={{ fontSize: 17, lineHeight: "20px", fontWeight: 700, color: tc.text }}>{date.getDate()}</Typography>
  </Box>
);
