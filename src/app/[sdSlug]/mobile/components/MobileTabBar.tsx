"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Box, Icon, Typography } from "@mui/material";
import { type LinkInterface } from "@churchapps/helpers";
import { Locale } from "@churchapps/apphelper";
import { mobileTheme, linkTypeToIcon, mobileSlugFromPath } from "./mobileTheme";
import { CALENDAR_ROUTE, MAX_LINK_TABS, isRouteActive, phoneTabs } from "./MobileAppBar";

export { MAX_LINK_TABS };

export const MobileTabBar = ({ links, signedIn = false }: { links: LinkInterface[]; signedIn?: boolean }) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const slug = mobileSlugFromPath(pathname) || "dashboard";
  const tc = mobileTheme.colors;

  const tabs = [
    { key: "home", href: "/mobile/dashboard", icon: "home", label: Locale.label("mobile.components.home"), active: slug === "dashboard" },
    ...phoneTabs(links, signedIn).map((t) => ({
      key: t.key,
      href: t.route,
      icon: t.linkType ? linkTypeToIcon(t.linkType, t.icon) : (t.icon || "apps"),
      label: t.labelKey ? Locale.label(t.labelKey) : (t.label || ""),
      // Me and the calendar share a screen; only the calendar view lights this tab.
      active: isRouteActive(t.route, slug, searchParams) && (t.route !== CALENDAR_ROUTE || searchParams?.get("view") === "upcoming")
    })),
    { key: "more", href: "/mobile/more", icon: "more_horiz", label: Locale.label("mobile.components.more"), active: slug === "more" }
  ];

  return (
    <Box
      component="nav"
      aria-label={Locale.label("mobile.components.navigation")}
      sx={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        display: { xs: "flex", md: "none" },
        alignItems: "stretch",
        justifyContent: "center",
        bgcolor: tc.surface,
        borderTop: `1px solid ${tc.border}`,
        pt: "6px",
        px: "4px",
        pb: `calc(8px + ${mobileTheme.safe.bottom})`,
        minHeight: `${mobileTheme.tabBarHeight}px`,
        zIndex: (theme) => theme.zIndex.appBar
      }}
    >
      {tabs.map((t) => (
        <Box
          key={t.key}
          component={Link}
          href={t.href}
          data-testid={`tab-${t.key}`}
          aria-current={t.active ? "page" : undefined}
          sx={{
            flex: 1,
            minWidth: 0,
            // On a tablet the five buttons stay a thumb-sized group in the middle instead of spreading edge to edge.
            maxWidth: { sm: 128 },
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "4px",
            textDecoration: "none",
            transition: "color 180ms ease",
            "&:active > div": { transform: "scale(0.92)" },
            color: t.active ? tc.onSelected : tc.textSecondary
          }}
        >
          <Box sx={{ width: 56, height: 30, borderRadius: 999, display: "grid", placeItems: "center", bgcolor: t.active ? tc.selected : "transparent", transition: "background-color 200ms ease, transform 140ms ease" }}>
            <Icon sx={{ fontSize: 22 }}>{t.icon}</Icon>
          </Box>
          <Typography noWrap sx={{ fontSize: 11.5, fontWeight: t.active ? 650 : 500, lineHeight: 1, color: "inherit", maxWidth: "100%" }}>
            {t.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};
