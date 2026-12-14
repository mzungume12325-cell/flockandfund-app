"use client";

// Flock & Fund: the member Directory screen, built from the Figma design (directory 55:444, list row 52:13).
// Who is listed is the server's decision (the church's directory setting, and people who asked not to be listed);
// this screen only searches and sorts what it is given. Sorting and search: helpers/memberMe.ts.
import React, { useContext } from "react";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import { ApiHelper, Locale, UserHelper } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import { Permissions, type PersonInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { isActivePerson } from "@/helpers/activePeople";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { parseMembershipStatuses, resolveBaseStatus } from "@/helpers/MembershipStatuses";
import { mobileTheme, onBackgroundVars } from "../mobileTheme";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { Highlight, PageHead, QuietEmpty, SearchField, personPhoto } from "../kit";
import { ListCard, ListRow, ListSection, RoundAvatar, cardSx, headSx, screenSx } from "../ListCard";
import { getInitials } from "../util";
import { dotLine, letterSections, searchPeople } from "../../helpers/memberMe";

interface Props {
  config?: ConfigurationInterface;
}

// Mirrors the Api gate (PersonController.canViewDirectory): statuses not listed here (Guest, Inactive) never pass,
// and the "Staff" tier (Admins Only) is out of every status's reach, so only People View gets in.
const STATUS_RANK: Record<string, number> = { staff: 3, member: 2, "regular attendee": 1, visitor: 0 };
const REQUIRED_RANK: Record<string, number> = { Staff: 4, Members: 2, "Regular Attendees": 1, Everyone: 0 };

export const CommunityPage = ({ config }: Props) => {
  const tc = mobileTheme.colors;
  const context = useContext(UserContext);
  const loggedIn = !!context?.user?.firstName;
  const [searchText, setSearchText] = React.useState("");

  const churchId = UserHelper.currentUserChurch?.church?.id || config?.church?.id;
  const { data: publicSettings, isFetched: settingsFetched } = useQuery<Record<string, string>>({
    queryKey: ["publicSettings", churchId],
    queryFn: () => ApiHelper.get(`/settings/public/${churchId}`, "MembershipApi"),
    enabled: loggedIn && !!churchId
  });

  // A church's own status ranks as the built-in status it behaves like.
  const membershipStatus = resolveBaseStatus(context?.userChurch?.person?.membershipStatus, parseMembershipStatuses(publicSettings?.membershipStatuses)).toLowerCase();
  // Staff with People View see everyone in B1Admin, so the Api lets them past the directory setting too.
  const canViewPeople = loggedIn && UserHelper.checkAccess(Permissions.membershipApi.people.view);
  const canViewDirectory = canViewPeople || (loggedIn && (STATUS_RANK[membershipStatus as string] ?? -1) >= (REQUIRED_RANK[publicSettings?.directoryVisibility as string] ?? REQUIRED_RANK.Members));
  const settingsSettled = !loggedIn || !churchId || settingsFetched;

  const { data: serverPeople = null, isFetching, isError: peopleError, refetch: refetchPeople } = useQuery<PersonInterface[]>({
    queryKey: ["/people", "MembershipApi"],
    queryFn: async () => {
      const data = await ApiHelper.get("/people", "MembershipApi");
      const list = Array.isArray(data) ? (data as PersonInterface[]) : [];
      return Array.from(new Map(list.map((p) => [p.id, p])).values()).filter(isActivePerson);
    },
    enabled: canViewDirectory,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
  });

  const people = canViewDirectory ? (isFetching && !serverPeople ? null : (serverPeople ?? null)) : [];

  const filteredPeople = React.useMemo<PersonInterface[] | null>(() => (people === null ? null : searchPeople(people, searchText)), [people, searchText]);
  const sections = React.useMemo(() => letterSections(filteredPeople || [], Locale.label("mobile.screens.otherLetter")), [filteredPeople]);
  const myId = context?.person?.id || context?.userChurch?.person?.id;

  const title = Locale.label("mobile.screenTitles.directory");

  if (settingsSettled && !canViewDirectory) {
    const returnUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.pathname) : "";
    const loginHref = returnUrl ? `/mobile/login?returnUrl=${returnUrl}` : "/mobile/login";
    return (
      <Box data-testid="directory-screen" sx={screenSx}>
        <PageHead title={title} sx={headSx} />
        <Box data-testid="directory-closed" sx={{ ...cardSx, p: "16px" }}>
          <Typography component="h2" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>
            {Locale.label(loggedIn ? "mobile.community.membersOnly" : "mobile.details.signInRequired")}
          </Typography>
          <QuietEmpty>
            {Locale.label(loggedIn ? "mobile.screens.directoryMembersBody" : "mobile.screens.directorySignInBody")}
          </QuietEmpty>
          {!loggedIn && (
            <Button variant="contained" sx={{ mt: "16px" }} onClick={() => { window.location.href = loginHref; }}>
              {Locale.label("mobile.components.signIn")}
            </Button>
          )}
        </Box>
      </Box>
    );
  }

  const renderRow = (p: PersonInterface) => {
    const display = p.name?.display || [p.name?.first, p.name?.last].filter(Boolean).join(" ") || Locale.label("mobile.components.unknown");
    return (
      <ListRow
        key={p.id}
        href={`/mobile/community/${p.id}`}
        data-testid="directory-row"
        leading={<RoundAvatar src={personPhoto(p)} initials={getInitials(p)} />}
        label={<Highlight text={display} term={searchText} />}
        line={dotLine([(p as { membershipStatus?: string }).membershipStatus, !!myId && p.id === myId && Locale.label("mobile.community.you")]) || undefined}
        sx={{ "& > div > span:first-of-type": { fontWeight: 600 } }}
        chevron
      />
    );
  };

  const total = people?.length || 0;

  return (
    <Box data-testid="directory-screen" sx={screenSx}>
      <PageHead title={title} sx={headSx} />
      <SearchField
        value={searchText}
        onChange={setSearchText}
        label={Locale.label("mobile.community.searchLabel")}
        placeholder={Locale.label("mobile.community.searchByName")}
        testId="directory-search"
        height={48}
        sx={{ borderRadius: "999px", bgcolor: tc.surface }}
      />
      {filteredPeople === null && peopleError && <Box sx={{ ...cardSx, p: "16px" }}><LoadErrorAlert onRetry={() => refetchPeople()} /></Box>}
      {filteredPeople === null && !peopleError && (
        <ListCard data-testid="directory-loading">
          {[0, 1, 2, 3].map((i) => (
            <Box key={i} sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 56, px: "12px", boxSizing: "border-box" }}>
              <Skeleton variant="circular" width={40} height={40} />
              <Skeleton variant="text" width="45%" height={20} />
            </Box>
          ))}
        </ListCard>
      )}
      {filteredPeople !== null && sections.length === 0 && (
        <Box data-testid="directory-empty" sx={{ ...cardSx, p: "16px" }}>
          <QuietEmpty>{searchText.trim() ? Locale.label("mobile.community.noMatch").replace("{}", searchText.trim()) : Locale.label("mobile.community.empty")}</QuietEmpty>
        </Box>
      )}
      {sections.map((section) => (
        <ListSection key={section.title} title={section.title}>
          <ListCard>{section.people.map(renderRow)}</ListCard>
        </ListSection>
      ))}
      {filteredPeople !== null && (
        <Typography data-testid="directory-note" sx={{ ...onBackgroundVars, fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>
          {dotLine([total > 0 && Locale.label(total === 1 ? "mobile.community.peopleCountOne" : "mobile.community.peopleCount").replace("{}", String(total)), Locale.label("mobile.community.listedNote")])}
        </Typography>
      )}
    </Box>
  );
};
