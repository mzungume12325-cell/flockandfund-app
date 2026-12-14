"use client";

// Flock & Fund: the member Groups screen, built from the Figma design (groups 55:84, list row 52:13).
// My groups, each one tap from its chat; then the church's other groups to join. Wording and sorting: helpers/memberGroups.ts.
import React, { useCallback, useContext, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, Skeleton, Typography, useMediaQuery } from "@mui/material";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Link from "next/link";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { EventInterface, GroupInterface, GroupJoinRequestInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme, onBackgroundVars } from "../mobileTheme";
import { useEngagementSort } from "../../hooks/useEngagementSort";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { DateHelper } from "@churchapps/helpers";
import { FilterPills, PageHead, QuietEmpty, SearchField, TextLink } from "../kit";
import { filterChoices, filterGroups, findableGroups, groupInitials, groupLine, joinKind } from "../../helpers/memberGroups";

interface Props {
  config?: ConfigurationInterface;
}

// The pending-requests endpoint joins in the group name.
type PendingJoinRequest = GroupJoinRequestInterface & { groupName?: string };

const ENGAGEMENT_STORAGE_KEY = "b1app-group-view-counts";
// A search box only earns its place once the list is longer than a screen.
const SEARCH_FROM = 9;
const FIND_FIRST = 6;
const tc = mobileTheme.colors;

const cardSx = { bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", boxSizing: "border-box" } as const;
const rowSx = { ...cardSx, display: "flex", alignItems: "center", gap: "8px", p: "8px", minHeight: 66, width: "100%" } as const;
const pressSx = { transition: "transform 140ms ease, opacity 140ms ease", "&:active": { opacity: 0.7 }, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } } as const;

const SectionLabel = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <Typography component="h2" id={id} sx={{ ...onBackgroundVars, fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.textSecondary, m: 0 }}>
    {children}
  </Typography>
);

const Section = ({ title, children, testId }: { title: string; children: React.ReactNode; testId?: string }) => {
  const id = React.useId();
  return (
    <Box component="section" aria-labelledby={id} data-testid={testId} sx={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
      <SectionLabel id={id}>{title}</SectionLabel>
      {children}
    </Box>
  );
};

// Figma "icon" tile: the group's picture, or its initials. Mine are in the brand colour, the rest are quiet.
const GroupTile = ({ group, mine }: { group: GroupInterface; mine?: boolean }) => {
  const [failed, setFailed] = React.useState(false);
  return (
    <Box aria-hidden sx={{ width: 48, height: 48, flex: "none", borderRadius: "10px", overflow: "hidden", bgcolor: mine ? tc.primary : tc.chip, color: mine ? tc.onPrimary : tc.primary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, lineHeight: "22px", fontWeight: 600 }}>
      {group.photoUrl && !failed
        ? <Box component="img" src={group.photoUrl} alt="" loading="lazy" onError={() => setFailed(true)} sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : groupInitials(group.name)}
    </Box>
  );
};

const Words = ({ title, line }: { title: React.ReactNode; line?: React.ReactNode }) => (
  <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
    <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{title}</Typography>
    {line && <Typography component="span" sx={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{line}</Typography>}
  </Box>
);

export const GroupsPage = ({ config: _config }: Props) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const context = useContext(UserContext);
  const loggedIn = !!context?.user?.firstName;
  const churchId = _config?.church?.id;
  const desktop = useMediaQuery("(min-width:900px)");
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState("");
  const [showAll, setShowAll] = React.useState(false);

  const { data: groups = null, isError: groupsError, refetch: refetchGroups } = useQuery<GroupInterface[]>({
    queryKey: ["my-groups", context?.user?.id],
    queryFn: async () => {
      const data = await ApiHelper.get("/groups/my", "MembershipApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  // The church's own list of groups, the same one its website shows: what there is to join, and how many are in each.
  const { data: churchGroups = [] } = useQuery<GroupInterface[]>({
    queryKey: ["church-groups-public", churchId],
    queryFn: async () => {
      try {
        const data = await ApiHelper.getAnonymous(`/groups/public/${churchId}/list`, "MembershipApi");
        return Array.isArray(data) ? data : [];
      } catch { return []; }
    },
    enabled: !!churchId,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  const { data: pendingRequests = [], refetch: refetchPending } = useQuery<PendingJoinRequest[]>({
    queryKey: ["my-pending-requests", context?.user?.id],
    queryFn: async () => {
      const data = await ApiHelper.get("/groupjoinrequests/my", "MembershipApi");
      return Array.isArray(data) ? data.filter((r: PendingJoinRequest) => r.status === "pending") : [];
    },
    enabled: loggedIn,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  const [cancelRequestError, setCancelRequestError] = React.useState("");

  const handleCancelRequest = async (id: string) => {
    setCancelRequestError("");
    try {
      await ApiHelper.delete(`/groupjoinrequests/${id}`, "MembershipApi");
      refetchPending();
      queryClient.invalidateQueries({ queryKey: ["my-join-requests"] });
    } catch {
      setCancelRequestError(Locale.label("mobile.screens.unableToSaveChanges"));
    }
  };

  const { data: registerableEvents = [] } = useQuery<EventInterface[]>({
    queryKey: ["events-registerable", loggedIn, context?.user?.id, churchId],
    queryFn: async () => {
      // Signed-out visitors get the church's public list, so they can still find an event to register for.
      const data = loggedIn
        ? await ApiHelper.get("/events/registerable", "ContentApi")
        : await ApiHelper.getAnonymous(`/events/public/registerable/${churchId}`, "ContentApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn || !!churchId,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  // /events/registerable returns every registration-enabled event; only show ones that haven't ended (or recur).
  const upcomingEvents = useMemo(() => {
    const now = Date.now();
    return registerableEvents.filter((event) => {
      if (event.recurrenceRule) return true;
      const endTime = new Date(event.end || event.start || "").getTime();
      return isNaN(endTime) || endTime >= now;
    });
  }, [registerableEvents]);

  const effectiveGroups = loggedIn ? groups : [];

  const getGroupId = useCallback((g: GroupInterface) => g.id || "", []);
  const { sorted: orderedGroups, increment: incrementViewCount } = useEngagementSort(
    effectiveGroups,
    ENGAGEMENT_STORAGE_KEY,
    getGroupId
  );

  const query = search.trim().toLowerCase();
  const myGroups = useMemo(
    () => (query ? orderedGroups.filter((g) => (g.name || "").toLowerCase().includes(query)) : orderedGroups),
    [orderedGroups, query]
  );

  const countWords = { one: Locale.label("mobile.groups.personCountOne"), many: Locale.label("mobile.groups.peopleCount") };
  const memberCounts = useMemo(() => new Map(churchGroups.map((g) => [g.id, g.memberCount])), [churchGroups]);

  // Nothing to join is offered until we know which groups are already mine.
  const toJoin = useMemo(
    () => (effectiveGroups === null ? [] : findableGroups(churchGroups, effectiveGroups.map((g) => g.id))),
    [churchGroups, effectiveGroups]
  );
  const choices = useMemo(() => filterChoices(toJoin), [toJoin]);
  const activeFilter = choices.includes(filter) ? filter : "";
  const filtered = filterGroups(toJoin, activeFilter);
  const shown = showAll ? filtered : filtered.slice(0, FIND_FIRST);

  const formatEventTime = (event: EventInterface) => {
    if (!event.start) return "";
    const start = new Date(event.start);
    if (isNaN(start.getTime())) return "";
    if (event.allDay) {
      return `${start.toLocaleDateString(DateHelper.locale, { month: "short", day: "numeric", year: "numeric" })} (${Locale.label("mobile.group.allDay")})`;
    }
    const fmtDate = (d: Date) => d.toLocaleDateString(DateHelper.locale, { weekday: "short", month: "short", day: "numeric" });
    const fmtTime = (d: Date) => d.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" });
    if (!event.end) return `${fmtDate(start)} · ${fmtTime(start)}`;
    const end = new Date(event.end);
    if (isNaN(end.getTime())) return `${fmtDate(start)} · ${fmtTime(start)}`;
    if (start.toDateString() === end.toDateString()) {
      return `${fmtDate(start)} · ${fmtTime(start)} – ${fmtTime(end)}`;
    }
    return `${fmtDate(start)} ${fmtTime(start)} – ${fmtDate(end)} ${fmtTime(end)}`;
  };

  const renderMyGroup = (group: GroupInterface) => {
    const g = group as GroupInterface & { discussionsEnabled?: boolean; announcementsEnabled?: boolean };
    const canMessage = g.discussionsEnabled !== false || g.announcementsEnabled !== false;
    // The message button sits beside the group, not inside its link: one tap from the list to the group's messages.
    return (
      <Box key={group.id} className="group-row" data-testid="group-row" sx={rowSx}>
        <Box
          component={Link}
          href={`/mobile/groups/${group.id}`}
          onClick={() => { if (group.id) incrementViewCount(group.id); }}
          data-testid="group-row-open"
          sx={{ ...pressSx, flex: 1, minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", gap: "8px", textDecoration: "none", color: "inherit", borderRadius: "10px" }}
        >
          <GroupTile group={group} mine />
          <Words title={group.name} line={groupLine(group, countWords, memberCounts.get(group.id)) || undefined} />
          {!canMessage && <ChevronRightIcon aria-hidden sx={{ flex: "none", fontSize: 20, color: tc.textSecondary }} />}
        </Box>
        {canMessage && (
          <Box
            component={Link}
            href={`/mobile/groups/${group.id}?view=messages`}
            data-testid="group-row-message"
            aria-label={Locale.label("mobile.group.messageGroup").replace("{}", group.name || "")}
            sx={{ ...pressSx, width: 44, height: 44, flex: "none", borderRadius: "50%", bgcolor: tc.chip, color: tc.primary, display: "flex", alignItems: "center", justifyContent: "center", "&:active": { transform: "scale(0.94)" } }}
          >
            <ChatBubbleOutlineIcon sx={{ fontSize: 20 }} />
          </Box>
        )}
      </Box>
    );
  };

  const renderFindGroup = (group: GroupInterface) => {
    const kind = joinKind(group);
    const href = `/mobile/groups/${group.slug || group.id}`;
    // Signed in, the words on the right start the joining on the group's own page. A closed group only opens.
    const action = loggedIn && kind !== "closed";
    return (
      <Box key={group.id} data-testid="group-find-row" sx={rowSx}>
        <Box component={Link} href={href} data-testid="group-find-open" sx={{ ...pressSx, flex: 1, minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", gap: "8px", textDecoration: "none", color: "inherit", borderRadius: "10px" }}>
          <GroupTile group={group} />
          <Words title={group.name} line={groupLine(group, countWords) || undefined} />
          {!action && <ChevronRightIcon aria-hidden sx={{ flex: "none", fontSize: 20, color: tc.textSecondary }} />}
        </Box>
        {action && (
          <Box
            component={Link}
            href={`${href}?join=1`}
            data-testid="group-find-join"
            aria-label={`${Locale.label(kind === "ask" ? "mobile.groups.askToJoin" : "mobile.groups.join")}: ${group.name || ""}`}
            sx={{ ...pressSx, flex: "none", minHeight: 44, minWidth: 44, px: "6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.link, textDecoration: "none", whiteSpace: "nowrap", borderRadius: "10px" }}
          >
            {Locale.label(kind === "ask" ? "mobile.groups.askToJoin" : "mobile.groups.join")}
          </Box>
        )}
      </Box>
    );
  };

  const hasAnyGroups = effectiveGroups !== null && effectiveGroups.length > 0;

  const renderEmpty = () => {
    const returnUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.pathname) : "";
    return (
      <Box data-testid="groups-empty" sx={{ ...cardSx, p: "16px" }}>
        <Typography sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>
          {Locale.label(loggedIn ? "mobile.screens.noGroupsTitle" : "mobile.screens.groupsSignInTitle")}
        </Typography>
        <QuietEmpty>{Locale.label(loggedIn ? (toJoin.length > 0 ? "mobile.groups.noGroupsBody" : "mobile.screens.noGroupsBody") : "mobile.screens.groupsSignInBody")}</QuietEmpty>
        {(!loggedIn || toJoin.length === 0) && (
          <Box sx={{ display: "flex", gap: "8px", flexWrap: "wrap", mt: "16px" }}>
            {!loggedIn && (
              <Button variant="contained" href={returnUrl ? `/mobile/login?returnUrl=${returnUrl}` : "/mobile/login"} data-testid="groups-sign-in">
                {Locale.label("mobile.components.signIn")}
              </Button>
            )}
            {toJoin.length === 0 && (
              <Button variant="outlined" onClick={() => router.push("/groups")} data-testid="groups-browse">
                {Locale.label("mobile.screens.browseGroups")}
              </Button>
            )}
          </Box>
        )}
      </Box>
    );
  };

  const mineSection = (
    <Section title={Locale.label("mobile.groups.myGroups")} testId="groups-mine">
      {effectiveGroups === null && groupsError && <Box sx={{ ...cardSx, p: "16px" }}><LoadErrorAlert onRetry={() => refetchGroups()} /></Box>}
      {effectiveGroups === null && !groupsError && [0, 1, 2].map((k) => (
        <Box key={k} data-testid="groups-loading" sx={rowSx}>
          <Skeleton variant="rounded" width={48} height={48} sx={{ borderRadius: "10px", flex: "none" }} />
          <Box sx={{ flex: 1 }}><Skeleton variant="text" width="60%" /><Skeleton variant="text" width="40%" /></Box>
        </Box>
      ))}
      {effectiveGroups !== null && effectiveGroups.length === 0 && renderEmpty()}
      {hasAnyGroups && effectiveGroups.length >= SEARCH_FROM && (
        <SearchField value={search} onChange={setSearch} label={Locale.label("mobile.group.searchYourGroups")} testId="groups-search" height={48} sx={{ borderRadius: "999px", bgcolor: tc.surface }} />
      )}
      {hasAnyGroups && myGroups.map(renderMyGroup)}
      {hasAnyGroups && myGroups.length === 0 && <QuietEmpty sx={{ ...onBackgroundVars, py: "8px" }}>{Locale.label("mobile.group.noResults")}</QuietEmpty>}
    </Section>
  );

  const findSection = toJoin.length > 0 && (
    <Section title={Locale.label("mobile.groups.findAGroup")} testId="groups-find">
      {choices.length > 0 && (
        <Box sx={{ ...onBackgroundVars, mx: { xs: "-16px", md: 0 }, px: { xs: "16px", md: 0 }, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, "& button": { minHeight: 44, bgcolor: tc.surface }, "& button[aria-pressed=\"true\"]": { bgcolor: tc.selected } }}>
          <FilterPills
            label={Locale.label("mobile.groups.findAGroup")}
            value={activeFilter}
            onChange={(v) => { setFilter(v); setShowAll(false); }}
            options={[{ value: "", label: Locale.label("mobile.groups.all") }, ...choices.map((c) => ({ value: c, label: c }))]}
          />
        </Box>
      )}
      {shown.map(renderFindGroup)}
      {filtered.length > shown.length && (
        <Box sx={{ pt: "4px" }}>
          <Button variant="outlined" onClick={() => setShowAll(true)} data-testid="groups-find-more">
            {Locale.label("mobile.groups.showAll").replace("{}", String(filtered.length))}
          </Button>
        </Box>
      )}
    </Section>
  );

  const pendingSection = pendingRequests.length > 0 && (
    <Section title={Locale.label("mobile.screens.pendingRequests")} testId="my-pending-requests">
      {cancelRequestError && <Typography role="alert" sx={{ color: tc.error, fontSize: 14 }}>{cancelRequestError}</Typography>}
      {pendingRequests.map((req) => {
        const name = req.groupName || req.group?.name || Locale.label("mobile.screens.groupFallback");
        return (
          <Box key={req.id} data-testid={`my-pending-${req.id}`} sx={{ ...rowSx, pr: "14px" }}>
            <GroupTile group={{ name }} />
            <Words title={name} line={req.requestDate ? Locale.label("mobile.screens.requestedOn").replace("{}", new Date(req.requestDate).toLocaleDateString(DateHelper.locale)) : undefined} />
            <TextLink danger onClick={() => handleCancelRequest(req.id || "")} data-testid={`cancel-request-${req.id}`}>{Locale.label("mobile.group.cancelRequest")}</TextLink>
          </Box>
        );
      })}
    </Section>
  );

  const eventsSection = upcomingEvents.length > 0 && (
    <Section title={Locale.label("mobile.screens.upcomingEvents")} testId="groups-events">
      {upcomingEvents.map((event) => (
        <Box key={event.id} sx={{ ...rowSx, px: "14px" }}>
          <Words title={event.title} line={formatEventTime(event)} />
          <TextLink href={`/mobile/register/${event.id}`}>{Locale.label("mobile.group.register")}</TextLink>
        </Box>
      ))}
    </Section>
  );

  const hasSide = pendingRequests.length > 0 || upcomingEvents.length > 0;
  const columnSx = { display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 } as const;

  return (
    <Box data-testid="groups-screen">
      <PageHead title={Locale.label("groupsPage.groupsHeading")} sx={{ pb: "16px" }} />
      {desktop && hasSide ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: "24px", alignItems: "start" }}>
          <Box sx={columnSx}>{mineSection}{findSection}</Box>
          <Box sx={columnSx}>{pendingSection}{eventsSection}</Box>
        </Box>
      ) : (
        <Box sx={{ ...columnSx, px: { xs: "16px", md: 0 }, pb: "8px" }}>
          {mineSection}
          {pendingSection}
          {findSection}
          {eventsSection}
        </Box>
      )}
    </Box>
  );
};
