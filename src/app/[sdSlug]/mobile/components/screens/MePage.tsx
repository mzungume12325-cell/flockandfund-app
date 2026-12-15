"use client";

// Flock & Fund: the member Me screen, built from the Figma design (me 52:186, list row 52:13): who you are, what is
// coming up, your giving, then every place of yours as a row. Its ?view=upcoming slice is the Events screen (Calendar tab).
import React, { useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Button, IconButton, Skeleton, Typography } from "@mui/material";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ViewListIcon from "@mui/icons-material/ViewList";
import { ApiHelper, ArrayHelper, CurrencyHelper, DateHelper, Locale, PersonHelper } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import type { AssignmentInterface, DonationInterface, PersonInterface, PlanInterface, PositionInterface, TaskInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { EnvironmentHelper } from "@/helpers/EnvironmentHelper";
import { getFirstDayOfWeek } from "@/helpers/firstDayOfWeek";
import { mobileTheme } from "../mobileTheme";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { expandMonthEvents, expandUpcomingEvents, upcomingKindMeta, type UpcomingKind } from "../HomeTeasers";
import { MonthGrid, eventDayKeys, isoDate, startOfMonth } from "../MonthGrid";
import { memberGivingYearLimit } from "../../helpers/givingYears";
import { useMyAttendance, useMyCards, useMyFormSubmissions, useMyGroups, useMyRegistrations, useMyTasks } from "../../helpers/myRecords";
import { getInitials } from "../util";
import type { EventRow } from "../group/GroupCalendarTab";
import { MyTaskSheet, TaskRow } from "./CardSheet";
import { EventFilterChips, EventRowCard, EventRowSkeleton, EventsEmpty, EventsSections, type EventListItem } from "../EventsList";
import { ALL_FILTER, MY_GROUPS_FILTER, eventTags, filterEvents, signedUpNames, tagChoices } from "../../helpers/memberEvents";
import { BackVerb, Eyebrow, PageHead, QuietEmpty, RowList, TextLink, personPhoto, useSliceView, ViewToggle } from "../kit";
import { ListCard, ListRow, ListSection, RoundAvatar, cardSx, headSx, pressSx, screenSx } from "../ListCard";
import { dotLine, givenInYear, householdLine, visitsSince } from "../../helpers/memberMe";
import { DeleteAccountPage } from "./DeleteAccountPage";
import { BlockedPeoplePage } from "./BlockedPeoplePage";

interface Props {
  config: ConfigurationInterface;
}

interface UpcomingItem {
  kind: UpcomingKind;
  date: Date;
  end?: Date;
  title: string;
  subtitle?: string;
  href: string;
  key: string;
  photoUrl?: string;
  allDay?: boolean;
  eventId?: string;
  groupId?: string;
  location?: string;
  tags?: string;
  registrationEnabled?: boolean;
  /** Who is on the member's sign-up: "you and Luis". */
  people?: string;
}

interface PlanTime {
  planId?: string;
  startTime?: string | Date;
  teams?: string;
}

interface HouseholdMember extends PersonInterface {
  householdRole?: string;
}

// Read out but not shown: the List and Calendar buttons on Events are icons.
const hiddenSx = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" } as const;

const TEASER_COUNT = 3;
// Three months of weekly events is a long list; the Events screen brings it a page at a time.
const UPCOMING_LIMIT = 400;

type UpcomingMode = "list" | "month";
const UPCOMING_MODE_KEY = "b1-me-upcoming-view";

export const MePage = ({ config }: Props) => {
  const tc = mobileTheme.colors;
  const context = useContext(UserContext);
  const [view, setView] = useSliceView();
  const pathname = usePathname() || "/mobile/me";
  const loggedIn = !!context?.user?.firstName;
  const personId = context?.person?.id || context?.userChurch?.person?.id;
  const givingEnabled = !!personId;
  const [upcomingMode, setUpcomingMode] = useState<UpcomingMode>("list");
  const [currentMonth, setCurrentMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string>(() => isoDate(new Date()));
  const [eventFilter, setEventFilter] = useState<string>(ALL_FILTER);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(UPCOMING_MODE_KEY);
      if (saved === "month" || saved === "list") setUpcomingMode(saved);
    } catch { /* storage blocked — keep list view */ }
  }, []);

  const changeUpcomingMode = (mode: UpcomingMode) => {
    setUpcomingMode(mode);
    try { localStorage.setItem(UPCOMING_MODE_KEY, mode); } catch { /* storage blocked */ }
  };

  const { data: assignments = [], isLoading: assignmentsLoading, isError: assignmentsError, refetch: refetchAssignments } = useQuery<AssignmentInterface[]>({
    queryKey: ["/assignments/my", "DoingApi", context?.user?.id],
    queryFn: async () => {
      const data = await ApiHelper.get("/assignments/my", "DoingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn,
    staleTime: 5 * 60 * 1000
  });

  const positionIds = useMemo(() => [...ArrayHelper.getUniqueValues(assignments, "positionId")].sort(), [assignments]);
  const positionIdsKey = positionIds.join(",");

  const { data: positions = [] } = useQuery<PositionInterface[]>({
    queryKey: ["/positions/ids", "DoingApi", positionIdsKey],
    queryFn: async () => {
      const data = await ApiHelper.get("/positions/ids?ids=" + positionIdsKey, "DoingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn && positionIds.length > 0,
    staleTime: 10 * 60 * 1000
  });

  const planIds = useMemo(() => [...ArrayHelper.getUniqueValues(positions, "planId")].sort(), [positions]);
  const planIdsKey = planIds.join(",");

  const { data: plans = [] } = useQuery<PlanInterface[]>({
    queryKey: ["/plans/ids", "DoingApi", planIdsKey],
    queryFn: async () => {
      const data = await ApiHelper.get("/plans/ids?ids=" + planIdsKey, "DoingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn && planIds.length > 0,
    staleTime: 10 * 60 * 1000
  });

  // Plans store only a date; the service times carry the hour.
  const { data: planTimes = [] } = useQuery<PlanTime[]>({
    queryKey: ["/times/plans", "DoingApi", planIdsKey],
    queryFn: async () => {
      const data = await ApiHelper.get("/times/plans?planIds=" + planIdsKey, "DoingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn && planIds.length > 0,
    staleTime: 10 * 60 * 1000
  });

  const { data: registrations = [], isLoading: registrationsLoading, isError: registrationsError, refetch: refetchRegistrations } = useMyRegistrations(personId, loggedIn);

  const { data: timeline = [], isLoading: timelineLoading, isError: timelineError, refetch: refetchTimeline } = useQuery<EventRow[]>({
    queryKey: ["/events/timeline"],
    queryFn: async () => {
      const data = await ApiHelper.get("/events/timeline", "ContentApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn,
    staleTime: 60 * 1000
  });

  const { data: bookingCatalog = { rooms: [], resources: [] } } = useQuery<{ rooms: unknown[]; resources: unknown[] }>({
    queryKey: ["me-booking-catalog"],
    queryFn: async () => {
      const [rooms, resources] = await Promise.all([
        ApiHelper.get("/rooms", "ContentApi").catch((): unknown[] => []),
        ApiHelper.get("/resources", "ContentApi").catch((): unknown[] => [])
      ]);
      return { rooms: Array.isArray(rooms) ? rooms : [], resources: Array.isArray(resources) ? resources : [] };
    },
    enabled: loggedIn,
    staleTime: 5 * 60 * 1000
  });
  const hasBookingCatalog = (bookingCatalog.rooms.length + bookingCatalog.resources.length) > 0;

  // Same keys and fetchers as ProfileEditPage / GroupsPage / DonatePage so the caches are shared.
  const { data: serverPerson } = useQuery<PersonInterface>({
    queryKey: ["person", personId],
    queryFn: () => ApiHelper.get("/people/" + personId, "MembershipApi"),
    enabled: loggedIn && !!personId
  });
  const householdId = serverPerson?.householdId;

  const { data: household = [] } = useQuery<HouseholdMember[]>({
    queryKey: ["household", householdId],
    queryFn: async () => {
      const data = await ApiHelper.get(`/people/household/${householdId}`, "MembershipApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn && !!householdId
  });

  const { data: groups = [] } = useMyGroups(loggedIn, context?.user?.id);
  const { data: myCards = [] } = useMyCards(loggedIn);
  const { data: myTasks = [] } = useMyTasks(personId, loggedIn);
  const [openTask, setOpenTask] = useState<TaskInterface | null>(null);
  const { data: formSubmissions = [], isLoading: formsLoading } = useMyFormSubmissions(loggedIn);
  const { data: attendance = [], isLoading: attendanceLoading } = useMyAttendance(loggedIn);

  const { data: donations = [] } = useQuery<DonationInterface[]>({
    queryKey: ["donations", personId],
    queryFn: async () => {
      const data = await ApiHelper.get("/donations/my", "GivingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: loggedIn && givingEnabled
  });

  // Serving and registrations on any date; the list and the month grid each cut what they need.
  const fixedItems = useMemo<UpcomingItem[]>(() => {
    const items: UpcomingItem[] = [];

    assignments.forEach((a) => {
      const position = positions.find((p) => p.id === a.positionId);
      if (!position) return;
      const plan = plans.find((p) => p.id === position.planId);
      if (!plan?.serviceDate) return;
      const serviceDate = DateHelper.toDate(plan.serviceDate);
      const category = position.categoryName || "";
      const times = planTimes
        .filter((t) => t.planId === plan.id && t.startTime)
        .map((t) => ({ start: new Date(t.startTime as string | Date), teams: (t.teams || "").split(",").map((s) => s.trim()) }))
        .sort((x, y) => x.start.getTime() - y.start.getTime());
      const time = times.find((t) => category && t.teams.includes(category)) || times[0];
      const date = time ? time.start : serviceDate;
      items.push({ kind: "serving", date, allDay: !time, title: plan.name || Locale.label("mobile.me.serving"), subtitle: position.name, href: `/mobile/plans/${plan.id}`, key: `serv-${a.id}` });
    });

    registrations.forEach((r) => {
      const start = r.event?.start;
      if (!start) return;
      const date = new Date(start);
      if (isNaN(date.getTime()) || r.status === "cancelled") return;
      const ev = r.event as (typeof r.event & { location?: string }) | undefined;
      items.push({
        kind: "registration",
        date,
        title: ev?.title || Locale.label("mobile.me.registration"),
        href: r.eventId ? `/mobile/register/${r.eventId}` : "/mobile/registrations",
        key: `reg-${r.id}`,
        photoUrl: ev?.photoUrl || undefined,
        allDay: !!ev?.allDay,
        eventId: r.eventId,
        groupId: ev?.groupId,
        location: ev?.location || undefined,
        tags: ev?.tags || undefined,
        people: signedUpNames(r.members || [], personId, Locale.label("mobile.events.you"), Locale.label("mobile.events.and"))
      });
    });
    return items;
  }, [assignments, positions, plans, planTimes, registrations, personId]);

  const upcoming = useMemo<UpcomingItem[]>(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = fixedItems.filter((i) => i.date >= (i.kind === "serving" ? startOfToday : now));

    // Expand recurring group events across the next few months, keep future occurrences.
    // An event the member signed up for shows once, as the sign-up; one that takes sign-ups opens its sign-up screen.
    const signedUp = new Set(items.filter((i) => i.kind === "registration").map((i) => `${i.eventId}-${i.date.getTime()}`));
    expandUpcomingEvents(timeline, now).forEach((e) => {
      if (signedUp.has(`${e.eventId}-${e.date.getTime()}`)) return;
      items.push({ kind: "event", ...e, href: e.registrationEnabled && e.eventId ? `/mobile/register/${e.eventId}` : e.href });
    });

    items.sort((a, b) => a.date.getTime() - b.date.getTime());
    return items.slice(0, UPCOMING_LIMIT);
  }, [fixedItems, timeline]);

  // Month grid: everything in the viewed month, past days included and without the list's 12-item cap.
  const monthItemsByDate = useMemo<Record<string, UpcomingItem[]>>(() => {
    const items: UpcomingItem[] = fixedItems.filter((i) => i.date.getFullYear() === currentMonth.getFullYear() && i.date.getMonth() === currentMonth.getMonth());
    expandMonthEvents(timeline, currentMonth).forEach((e) => items.push({ kind: "event", ...e }));
    items.sort((a, b) => a.date.getTime() - b.date.getTime());
    const map: Record<string, UpcomingItem[]> = {};
    items.forEach((i) => {
      // A multi-day event shows on every day it covers.
      const keys = i.kind === "event" ? eventDayKeys(i.date, i.end, currentMonth) : [isoDate(i.date)];
      keys.forEach((key) => {
        if (!map[key]) map[key] = [];
        map[key].push(i);
      });
    });
    return map;
  }, [fixedItems, timeline, currentMonth]);

  const givingThisYear = useMemo(() => givenInYear(donations, new Date().getFullYear()), [donations]);

  const attendedLast90 = useMemo(() => visitsSince(attendance, 90), [attendance]);

  const otherHousehold = household.filter((h) => h.id !== personId);
  const activeRegistrations = registrations.filter((r) => r.status !== "cancelled").length;
  const stillLoading = assignmentsLoading || registrationsLoading || timelineLoading;
  // Any of the three sources failing means the list may be missing things: say so, with Try again.
  const eventsFailed = !stillLoading && (assignmentsError || registrationsError || timelineError);
  const retryEvents = () => { refetchAssignments(); refetchRegistrations(); refetchTimeline(); };

  if (!loggedIn) {
    const returnUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.pathname) : "";
    return (
      <PageHead title={Locale.label("mobile.me.signInTitle")} lede={Locale.label("mobile.me.signInBody")}>
        <Button variant="contained" href={returnUrl ? `/mobile/login?returnUrl=${returnUrl}` : "/mobile/login"}>
          {Locale.label("mobile.components.signIn")}
        </Button>
      </PageHead>
    );
  }

  const myGroupIds = new Set(groups.map((g) => g.id));
  const toListItem = (item: UpcomingItem): EventListItem => ({
    key: item.key,
    kind: item.kind,
    date: item.date,
    allDay: item.allDay,
    title: item.title,
    href: item.href,
    extras: [
      item.location,
      item.kind === "serving" && item.subtitle ? Locale.label("mobile.events.servingAs").replace("{}", item.subtitle) : item.subtitle,
      item.kind === "registration" ? Locale.label("mobile.events.signedUp").replace("{}", item.people || Locale.label("mobile.events.you")) : undefined
    ],
    tags: eventTags(item.tags),
    mine: item.kind === "serving" || (!!item.groupId && myGroupIds.has(item.groupId))
  });

  const handleSubscribe = async () => {
    const contentApi = EnvironmentHelper.Common?.ContentApi || "";
    if (!contentApi) return;
    const feed = await ApiHelper.get("/events/subscribe/mine", "ContentApi").catch((): null => null);
    if (!feed?.token) return;
    const httpsUrl = `${contentApi}/events/subscribe?churchId=${feed.churchId}&personId=${feed.personId}&token=${encodeURIComponent(feed.token)}`;
    const webcalUrl = httpsUrl.replace(/^https?:\/\//, "webcal://");
    try {
      window.location.href = webcalUrl;
    } catch {
      window.open(httpsUrl, "_blank", "noopener,noreferrer");
    }
  };

  if (view === "upcoming") {
    const shiftMonth = (delta: number) => setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
    const selectedItems = (monthItemsByDate[selected] || []).map(toListItem);
    const listItems = upcoming.map(toListItem);
    const someMine = listItems.some((i) => i.mine) && listItems.some((i) => !i.mine);
    const filters = [
      { value: ALL_FILTER, label: Locale.label("mobile.events.filterAll") },
      ...(someMine ? [{ value: MY_GROUPS_FILTER, label: Locale.label("mobile.events.filterMyGroups") }] : []),
      ...tagChoices(listItems).map((t) => ({ value: `tag:${t}`, label: t }))
    ];
    const filter = filters.some((f) => f.value === eventFilter) ? eventFilter : ALL_FILTER;
    return (
      <Box data-testid="events-screen" sx={{ px: { xs: "16px", md: 0 }, pt: { xs: "4px", md: 0 }, pb: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
        {/* A main tab of its own (Calendar), so it carries its own heading instead of a way back to Me. */}
        <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Typography component="h1" sx={{ flex: 1, minWidth: 0, fontFamily: mobileTheme.fonts.serif, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-0.25px", color: tc.text }}>
            {Locale.label("mobile.events.title")}
          </Typography>
          <Box data-testid="me-upcoming-toggle" sx={{ flex: "none", "& button": { minHeight: 44, minWidth: 44, justifyContent: "center", px: "10px" }, "& button > span": hiddenSx }}>
            <ViewToggle
              label={Locale.label("mobile.events.viewAs")}
              value={upcomingMode}
              onChange={changeUpcomingMode}
              options={[
                { value: "list", label: <span>{Locale.label("mobile.group.list")}</span>, icon: <ViewListIcon /> },
                { value: "month", label: <span>{Locale.label("mobile.group.calendar")}</span>, icon: <CalendarMonthIcon /> }
              ]}
            />
          </Box>
        </Box>
        {upcomingMode === "list" ? (
          <>
            {!stillLoading && filters.length > 1 && <EventFilterChips options={filters} value={filter} onChange={setEventFilter} />}
            <EventsSections items={filterEvents(listItems, filter)} loading={stillLoading} firstDayOfWeek={getFirstDayOfWeek(config?.church)} filtered={filter !== ALL_FILTER} onRetry={eventsFailed ? retryEvents : undefined} />
          </>
        ) : (
          <>
            <Box sx={{ bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", p: "12px 16px 16px" }}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Typography component="h2" data-testid="me-month-title" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>
                  {currentMonth.toLocaleDateString(DateHelper.locale, { month: "long", year: "numeric" })}
                </Typography>
                <Box sx={{ display: "flex", mr: "-10px" }}>
                  <IconButton onClick={() => shiftMonth(-1)} aria-label={Locale.label("mobile.group.previousMonth")} sx={{ color: tc.text, width: 44, height: 44 }}><ChevronLeftIcon /></IconButton>
                  <IconButton onClick={() => shiftMonth(1)} aria-label={Locale.label("mobile.group.nextMonth")} sx={{ color: tc.text, width: 44, height: 44 }}><ChevronRightIcon /></IconButton>
                </Box>
              </Box>
              <MonthGrid month={currentMonth} eventDays={monthItemsByDate} selected={selected} onSelect={setSelected} firstDayOfWeek={getFirstDayOfWeek(config?.church)} />
            </Box>
            <Box data-testid="me-selected-day" sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <Eyebrow component="h2">{new Date(selected + "T00:00:00").toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" })}</Eyebrow>
              {stillLoading
                ? [0, 1].map((i) => <EventRowSkeleton key={i} />)
                : eventsFailed && selectedItems.length === 0
                  ? <Box data-testid="events-load-error" sx={{ bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", p: "16px" }}><LoadErrorAlert onRetry={retryEvents} /></Box>
                  : selectedItems.length === 0
                    ? <EventsEmpty testId="events-empty-day" title={Locale.label("mobile.group.noEventsToday")} />
                    : selectedItems.map((item) => <EventRowCard key={item.key} item={item} testId={`me-item-${item.kind}`} />)}
            </Box>
          </>
        )}
        <Box sx={{ pt: "4px" }}>
          <TextLink data-testid="me-subscribe" onClick={handleSubscribe}>{Locale.label("mobile.events.subscribe")}</TextLink>
          <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, mt: "4px" }}>{Locale.label("mobile.me.subscribeHint")}</Typography>
        </Box>
      </Box>
    );
  }

  const name = context?.person?.name?.display || [context?.user?.firstName, context?.user?.lastName].filter(Boolean).join(" ");
  const photoUrl = context?.person?.photo ? PersonHelper.getPhotoUrl(context.person) : undefined;
  const membership = serverPerson?.membershipStatus || context?.person?.membershipStatus;
  const peopleWords = { one: Locale.label("mobile.community.peopleCountOne"), many: Locale.label("mobile.community.peopleCount") };
  const lastName = serverPerson?.name?.last || context?.person?.name?.last || context?.user?.lastName;

  // Delete my account (Figma 95:245): its own view of Me, so Keep my account comes straight back here.
  if (view === "deleteAccount") return <DeleteAccountPage backHref={pathname || "/mobile/me"} />;
  // Blocked people (Figma 112:560): Report and Block, App Review guideline 1.2.
  if (view === "blocked") return <BlockedPeoplePage backHref={pathname || "/mobile/me"} />;

  // My household: the people I share a household with, each opening their page, and the way to change it.
  if (view === "household") {
    return (
      <Box data-testid="me-household" sx={screenSx}>
        <Box>
          <BackVerb label={Locale.label("mobile.me.backToMe")} href={pathname} />
          <PageHead title={Locale.label("mobile.me.myHousehold")} lede={householdLine(lastName, household.length, Locale.label("mobile.me.householdOf"), peopleWords) || undefined} sx={headSx} />
        </Box>
        {otherHousehold.length === 0
          ? <Box sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.me.noHousehold")}</QuietEmpty></Box>
          : (
            <ListCard>
              {otherHousehold.map((h) => (
                <ListRow
                  key={h.id}
                  href={`/mobile/community/${h.id}`}
                  data-testid="me-household-row"
                  leading={<RoundAvatar src={personPhoto(h)} initials={getInitials(h)} />}
                  label={h.name?.display || Locale.label("mobile.components.unknown")}
                  line={h.householdRole || Locale.label("mobile.details.householdMember")}
                  chevron
                />
              ))}
            </ListCard>
          )}
        <Box><Button variant="outlined" component={Link} href="/mobile/profileEdit" data-testid="me-household-manage">{Locale.label("mobile.me.manageHousehold")}</Button></Box>
      </Box>
    );
  }

  const whenLine = (item: UpcomingItem) => {
    const day = item.date.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" });
    const time = item.allDay ? "" : item.date.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" });
    return dotLine([day, time, item.subtitle]);
  };

  const teasers = upcoming.slice(0, TEASER_COUNT);
  // Saying "nothing coming up" when the list simply did not load would be untrue.
  const upcomingFailed = !stillLoading && teasers.length === 0 && (assignmentsError || registrationsError || timelineError);
  const comingUp = (
    <ListCard data-testid="me-upcoming">
      {stillLoading && <Box sx={{ p: "12px" }}><Skeleton variant="text" width="35%" /><Skeleton variant="text" width="70%" /><Skeleton variant="text" width="55%" /></Box>}
      {upcomingFailed && <Box sx={{ p: "12px" }}><LoadErrorAlert onRetry={() => { refetchAssignments(); refetchRegistrations(); refetchTimeline(); }} /></Box>}
      {!stillLoading && !upcomingFailed && teasers.length === 0 && (
        <Box sx={{ p: "12px" }}>
          <Typography sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.goldText }}>{Locale.label("mobile.me.comingUp")}</Typography>
          <QuietEmpty>{Locale.label("mobile.me.nothingUpcoming")}</QuietEmpty>
        </Box>
      )}
      {!stillLoading && teasers.map((item, i) => (
        <Box key={item.key} component={Link} href={item.href} data-testid={`me-item-${item.kind}`} sx={{ ...pressSx, display: "flex", alignItems: "center", gap: "8px", p: "12px", minHeight: 48, boxSizing: "border-box", textDecoration: "none", color: "inherit" }}>
          <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
            <Typography component="span" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.goldText }}>
              {item.kind === "serving" && i === 0 ? Locale.label("mobile.me.servingNext") : Locale.label(upcomingKindMeta[item.kind].label)}
            </Typography>
            <Typography component="span" sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{item.title}</Typography>
            <Typography component="span" sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{whenLine(item)}</Typography>
          </Box>
          {item.photoUrl && <Box component="img" src={item.photoUrl} alt="" loading="lazy" data-testid="me-item-photo" sx={{ width: 64, height: 36, objectFit: "cover", borderRadius: "6px", flex: "none", display: "block" }} />}
        </Box>
      ))}
      {!stillLoading && upcoming.length > TEASER_COUNT && <ListRow onClick={() => setView("upcoming")} data-testid="me-upcoming-all" label={Locale.label("mobile.me.allUpcoming")} chevron />}
    </ListCard>
  );

  const giftsLabel = (n: number) => (n === 1 ? Locale.label("mobile.giving.giftCountOne") : Locale.label("mobile.giving.giftCount")).replace("{}", String(n));
  // The church decides which years of giving members see; a hidden current year takes giving off this screen, as before.
  const showGiving = givingEnabled && memberGivingYearLimit(config?.appearance as Record<string, unknown>) >= givingThisYear.year;
  const canGiveOnline = config?.allowDonations !== false;

  const taskCard = (title: string, tasks: TaskInterface[], testId: string, allLabel: string, allTestId: string) => tasks.length > 0 && (
    <ListSection title={title} testId={testId} action={tasks.length > TEASER_COUNT ? <TextLink href="/mobile/myTasks" data-testid={allTestId}>{allLabel}</TextLink> : undefined}>
      <Box sx={{ ...cardSx, px: "12px" }}>
        <RowList>{tasks.slice(0, TEASER_COUNT).map((t) => <TaskRow key={t.id} task={t} onOpen={setOpenTask} />)}</RowList>
      </Box>
    </ListSection>
  );

  // Wide screens (900px and up, Figma 136:336): the profile across the top, then two columns so the right side is not left empty.
  return (
    <Box data-testid="me-page" sx={{ ...screenSx, maxWidth: { md: "none" } }}>
      <Box data-testid="me-profile" sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <RoundAvatar src={photoUrl} initials={getInitials({ name: { first: context?.user?.firstName, last: context?.user?.lastName } })} size={64} strong />
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
          <Typography component="h1" sx={{ fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: tc.text, overflowWrap: "anywhere" }}>{name}</Typography>
          <Typography data-testid="me-profile-line" sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>
            {dotLine([membership, householdLine(lastName, household.length, Locale.label("mobile.me.householdOf"), peopleWords)])}
          </Typography>
        </Box>
      </Box>

      <Box data-testid="me-columns" sx={meColumnsSx}>
        <Box data-testid="me-col-main" sx={meColumnSx}>
          {comingUp}

          {taskCard(Locale.label("mobile.me.myCards"), myCards, "me-cards-section", Locale.label("mobile.me.allCards"), "me-cards-all")}
          {taskCard(Locale.label("mobile.me.myTasks"), myTasks, "me-tasks-section", Locale.label("mobile.me.allTasks"), "me-tasks-all")}

          {showGiving && (
            <Box data-testid="me-giving-summary" sx={{ bgcolor: tc.goldBg, borderRadius: "16px", p: "12px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label("mobile.giving.givenIn").replace("{}", String(givingThisYear.year))}</Typography>
              {givingThisYear.count === 0
                ? <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text }}>{Locale.label("mobile.me.noGiftsThisYear").replace("{}", String(givingThisYear.year))}</Typography>
                : (
                  <>
                    {givingThisYear.total !== null && (
                      <Typography data-testid="me-giving-total" sx={{ fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", fontVariantNumeric: "tabular-nums", color: tc.text }}>
                        {CurrencyHelper.formatCurrencyWithLocale(givingThisYear.total, givingThisYear.currency)}
                      </Typography>
                    )}
                    <Typography sx={{ fontSize: givingThisYear.total === null ? 15 : 13, lineHeight: givingThisYear.total === null ? "22px" : "18px", fontWeight: 500, color: givingThisYear.total === null ? tc.text : tc.textSecondary }}>{giftsLabel(givingThisYear.count)}</Typography>
                  </>
                )}
            </Box>
          )}

          {showGiving && (
            <ListCard data-testid="me-giving-rows">
              <ListRow href="/mobile/donate" data-testid="me-shortcut-donate" label={Locale.label("mobile.me.myGiving")} value={givingThisYear.count > 0 ? giftsLabel(givingThisYear.count) : undefined} chevron />
              {canGiveOnline && <ListRow href="/mobile/donate?view=manage" data-testid="me-row-monthly" label={Locale.label("mobile.giving.monthlyGift")} chevron />}
              <ListRow href="/mobile/donate?view=history" data-testid="me-row-statement" label={Locale.label("mobile.me.givingStatement")} value={String(givingThisYear.year)} chevron />
            </ListCard>
          )}
        </Box>

        <Box data-testid="me-col-side" sx={meColumnSx}>
          <ListCard data-testid="me-life-rows">
            <ListRow href="/mobile/groups" data-testid="me-row-groups" label={Locale.label("mobile.groups.myGroups")} value={groups.length > 0 ? String(groups.length) : undefined} chevron />
            {otherHousehold.length > 0 && <ListRow onClick={() => setView("household")} data-testid="me-row-household" label={Locale.label("mobile.me.myHousehold")} value={peopleWords.many.replace("{}", String(household.length))} chevron />}
            <ListRow href="/mobile/registrations" data-testid="me-shortcut-registrations" label={Locale.label("mobile.me.mySignUps")} value={activeRegistrations > 0 ? String(activeRegistrations) : undefined} chevron />
            <ListRow href="/mobile/myAttendance" data-testid="me-shortcut-myAttendance" label={Locale.label("mobile.me.myAttendanceRow")} value={!attendanceLoading && attendedLast90 > 0 ? Locale.label("mobile.me.inLast90").replace("{}", String(attendedLast90)) : undefined} chevron />
            <ListRow href="/mobile/myForms" data-testid="me-shortcut-myForms" label={Locale.label("mobile.me.myFormsRow")} value={!formsLoading && formSubmissions.length > 0 ? String(formSubmissions.length) : undefined} chevron />
            {hasBookingCatalog && <ListRow href="/mobile/myRequests" data-testid="me-shortcut-myRequests" label={Locale.label("mobile.me.myRequestsRow")} chevron />}
            {hasBookingCatalog && <ListRow href="/mobile/requestEvent" data-testid="me-shortcut-requestEvent" label={Locale.label("mobile.me.requestEventRow")} chevron />}
          </ListCard>

          <ListCard data-testid="me-inbox-rows">
            <ListRow href="/mobile/notifications" data-testid="me-row-inbox" label={Locale.label("mobile.inbox.title")} chevron />
            <ListRow href="/mobile/messages" data-testid="me-shortcut-messages" label={Locale.label("mobile.screenTitles.messages")} chevron />
            <ListRow href="/mobile/notificationPrefs" data-testid="me-shortcut-notificationPrefs" label={Locale.label("mobile.me.notificationSettings")} chevron />
          </ListCard>

          <ListCard data-testid="me-account-rows">
            <ListRow href="/mobile/profileEdit" data-testid="me-shortcut-profileEdit" label={Locale.label("mobile.me.personalDetails")} chevron />
            {showGiving && canGiveOnline && <ListRow href="/mobile/donate?view=manage" data-testid="me-row-waysToPay" label={Locale.label("mobile.me.waysToPay")} chevron />}
            <ListRow href="/mobile/community" data-testid="me-row-directory" label={Locale.label("mobile.screenTitles.directory")} chevron />
            <ListRow onClick={() => setView("blocked")} data-testid="me-row-blocked" label={Locale.label("mobile.moderation.blockedTitle")} chevron />
          </ListCard>

          <ListCard data-testid="me-delete-rows">
            <ListRow onClick={() => setView("deleteAccount")} data-testid="me-row-delete-account" label={<Box component="span" sx={{ color: tc.error }}>{Locale.label("mobile.me.deleteAccount")}</Box>} chevron />
          </ListCard>

          {/* Plain anchor, not a client Link: sign-out should reload and drop every kept-alive screen. */}
          <Box sx={{ display: "flex", justifyContent: "center" }}>
            <Box component="a" href="/mobile/logout" data-testid="me-sign-out" sx={{ minHeight: 44, minWidth: 44, px: "16px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.error, textDecoration: "none", borderRadius: "999px", "&:hover": { textDecoration: "underline" }, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}>
              {Locale.label("mobile.more.signOut")}
            </Box>
          </Box>
        </Box>
      </Box>
      <MyTaskSheet task={openTask} onClose={() => setOpenTask(null)} />
    </Box>
  );
};

// Phones and tablets: one column in the usual order. 900px and up: two columns side by side.
const meColumnSx = { display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 } as const;
const meColumnsSx = { display: { xs: "flex", md: "grid" }, flexDirection: "column", gap: "16px", gridTemplateColumns: { md: "minmax(0, 1fr) minmax(0, 1fr)" }, columnGap: { md: "24px" }, alignItems: { md: "start" } } as const;

export default MePage;
