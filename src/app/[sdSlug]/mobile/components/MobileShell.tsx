"use client";

import React, { useContext, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Box } from "@mui/material";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { DesktopBack, MobileAppBar, MobileTopHeader, phoneTabs } from "./MobileAppBar";
import { MobileTabBar } from "./MobileTabBar";
import { WebPushEnrollmentSync } from "./WebPushEnrollmentSync";
import { ChatNotificationBridge } from "./ChatNotificationBridge";
import { mobileTheme } from "./mobileTheme";
import { MobileThemeProvider } from "./MobileThemeProvider";
import { filterVisibleLinks, topLevelLinks, useChurchLinks } from "../hooks/useConfig";

interface Props {
  config: ConfigurationInterface;
  children: React.ReactNode;
}

export const MobileShell = (props: Props) => (
  <MobileThemeProvider config={props.config}>
    <MobileShellInner {...props} />
  </MobileThemeProvider>
);

const MobileShellInner = ({ config, children }: Props) => {
  const context = useContext(UserContext);
  const router = useRouter();

  const jwt = context?.userChurch?.jwt;
  const { data: rawLinks } = useChurchLinks(config?.church?.id, jwt);
  const links = useMemo(
    () => topLevelLinks(filterVisibleLinks(rawLinks, jwt ? context?.userChurch : null)),
    [rawLinks, jwt, context?.userChurch]
  );
  const rootRoutes = useMemo(() => ["/mobile/dashboard", "/mobile/more", ...phoneTabs(links, !!jwt).map((t) => t.route)], [links, jwt]);
  const goProfile = () => router.push("/mobile/profileEdit");

  // Each new screen fades in. Opacity only: a transform here would pull fixed bars and full-screen sheets out of place
  // while it runs. Nothing is remounted, so screens kept alive keep their state.
  const pathname = usePathname();
  const view = useSearchParams()?.get("view") || "";
  const screenRef = React.useRef<HTMLDivElement>(null);
  const firstScreen = React.useRef(true);
  React.useEffect(() => {
    if (firstScreen.current) { firstScreen.current = false; return; }
    const el = screenRef.current;
    if (!el?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  }, [pathname, view]);

  return (
    <Box className="mobileAppRoot" sx={{ minHeight: "100vh", maxWidth: "100%", overflowX: "hidden", bgcolor: mobileTheme.colors.background, color: mobileTheme.colors.text }}>
      <WebPushEnrollmentSync />
      {jwt && <ChatNotificationBridge personId={context?.person?.id} churchId={context?.userChurch?.church?.id} />}

      <MobileAppBar churchName={config?.church?.name} rootRoutes={rootRoutes} onAvatarClick={goProfile} />
      <MobileTopHeader churchName={config?.church?.name} links={links} onAvatarClick={goProfile} />

      <Box component="main" sx={{
        pt: { xs: `calc(${mobileTheme.headerHeight}px + ${mobileTheme.safe.top})`, md: "28px" },
        pb: { xs: `calc(${mobileTheme.tabBarHeight + 20}px + ${mobileTheme.safe.bottom})`, md: "48px" },
        px: { xs: 0, md: "32px" },
        // Tablets get one comfortable column instead of a stretched phone; the desktop header layout starts at md.
        maxWidth: { sm: mobileTheme.tabletMaxWidth, md: mobileTheme.contentMaxWidth },
        mx: "auto",
        width: "100%",
        boxSizing: "border-box"
      }}>
        <DesktopBack rootRoutes={rootRoutes} />
        <Box ref={screenRef} data-testid="screen-fade">{children}</Box>
      </Box>

      {/* No bottom bar before sign-in, unless the church keeps an open Home. */}
      {(jwt || (config?.appearance as { mobileHideSignInPrompt?: string } | undefined)?.mobileHideSignInPrompt === "true") && <MobileTabBar links={links} signedIn={!!jwt} />}
    </Box>
  );
};
