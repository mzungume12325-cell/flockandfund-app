"use client";

// Flock & Fund: the pieces of the member Events list and the event sign-up screen, built from the Figma design
// (event row 52:4, events 52:102, event sign-up 55:285). The wording and grouping live in helpers/memberEvents.ts.
import React from "react";
import Link from "next/link";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { DateHelper, Locale } from "@churchapps/apphelper";
import { mobileTheme } from "./mobileTheme";
import { LoadErrorAlert } from "./LoadErrorAlert";
import { ALL_FILTER, dateBlock, groupUpcoming, sectionMonthName, whenWhere, type EventSection } from "../helpers/memberEvents";

const tc = mobileTheme.colors;

export interface EventListItem {
  key: string;
  kind: string;
  date: Date;
  allDay?: boolean;
  title: string;
  href?: string;
  /** Shown after the day and time: the place, a serving position, who is signed up. */
  extras?: (string | undefined | null)[];
  tags?: string[];
  mine?: boolean;
}

const labelSx = { fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase" } as const;

export const EventLabel = ({ children, component = "h2", id }: { children: React.ReactNode; component?: React.ElementType; id?: string }) => (
  <Typography component={component} id={id} sx={{ ...labelSx, color: tc.eyebrow, m: 0 }}>{children}</Typography>
);

const cardSx = { bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", boxSizing: "border-box" } as const;

// Figma "Member / Event row": date block, title, when and where. A link when it has somewhere to go.
export const EventRowCard = ({ item, testId }: { item: Pick<EventListItem, "date" | "allDay" | "title" | "href" | "extras">; testId?: string }) => {
  const block = dateBlock(item.date, DateHelper.locale);
  const body = (
    <>
      <Box sx={{ flex: "none", width: 48, height: 52, borderRadius: "10px", bgcolor: tc.goldBg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontWeight: 600 }}>
        <Box component="span" sx={{ ...labelSx, color: tc.goldText }}>{block.month}</Box>
        <Box component="span" sx={{ fontSize: 16, lineHeight: "24px", color: tc.text, fontVariantNumeric: "tabular-nums" }}>{block.day}</Box>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
        <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{item.title}</Typography>
        <Typography component="span" sx={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>
          {whenWhere(item, item.extras || [], Locale.label("mobile.events.allDay"), DateHelper.locale)}
        </Typography>
      </Box>
      {item.href && <ChevronRightIcon aria-hidden sx={{ flex: "none", fontSize: 20, color: tc.textSecondary }} />}
    </>
  );
  const sx = {
    ...cardSx,
    display: "flex",
    alignItems: "center",
    gap: "8px",
    p: "8px",
    width: "100%",
    minHeight: 70,
    textAlign: "left",
    textDecoration: "none",
    color: "inherit",
    "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 }
  } as const;
  return item.href
    ? <Box component={Link} href={item.href} data-testid={testId} className="event-row" sx={sx}>{body}</Box>
    : <Box data-testid={testId} className="event-row" sx={sx}>{body}</Box>;
};

// Figma filter chips. The pill is 34 tall as drawn; the button around it is 44 so a finger finds it.
export const EventFilterChips = ({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) => (
  <Box role="group" aria-label={Locale.label("mobile.events.filterLabel")} data-testid="events-filter" sx={{ display: "flex", gap: "4px", my: "-5px", mx: "-16px", px: "16px", overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
    {options.map((o) => {
      const on = o.value === value;
      return (
        <Box
          key={o.value}
          component="button"
          type="button"
          aria-pressed={on}
          data-testid={`events-filter-${o.value === ALL_FILTER ? "all" : o.value}`}
          onClick={() => onChange(o.value)}
          sx={{ flex: "none", minHeight: 44, minWidth: 44, justifyContent: "center", p: 0, border: 0, background: "none", cursor: "pointer", fontFamily: "inherit", display: "inline-flex", alignItems: "center", "&:focus-visible > span": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}
        >
          <Box component="span" sx={{ display: "block", minWidth: 44, boxSizing: "border-box", px: "14px", py: on ? "8px" : "7px", borderRadius: 999, border: on ? 0 : `1px solid ${tc.border}`, bgcolor: on ? tc.primary : tc.surface, color: on ? tc.onPrimary : tc.text, fontSize: 13, lineHeight: "18px", fontWeight: 500, whiteSpace: "nowrap", transition: "background-color 160ms ease" }}>{o.label}</Box>
        </Box>
      );
    })}
  </Box>
);

const sectionTitle = (section: EventSection<EventListItem>, now: Date) => {
  if (section.kind === "thisWeek") return Locale.label("mobile.events.thisWeek");
  const month = sectionMonthName(section, now, DateHelper.locale);
  return section.kind === "laterThisMonth" ? Locale.label("mobile.events.laterIn").replace("{}", month) : month;
};

export const EventRowSkeleton = () => (
  <Box aria-hidden sx={{ ...cardSx, display: "flex", alignItems: "center", gap: "8px", p: "8px", minHeight: 70 }}>
    <Skeleton variant="rounded" width={48} height={52} sx={{ borderRadius: "10px", flex: "none" }} />
    <Box sx={{ flex: 1 }}>
      <Skeleton variant="text" width="62%" height={22} />
      <Skeleton variant="text" width="44%" height={18} />
    </Box>
  </Box>
);

export const EventsEmpty = ({ title, body, testId = "events-empty" }: { title: string; body?: string; testId?: string }) => (
  <Box data-testid={testId} sx={{ ...cardSx, p: "20px 16px" }}>
    <Typography component="h2" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>{title}</Typography>
    {body && <Typography sx={{ mt: "4px", fontSize: 15, lineHeight: "22px", color: tc.textSecondary }}>{body}</Typography>}
  </Box>
);

// Weekly events repeat, so the list opens with the nearest ones and brings the rest a page at a time.
const PAGE = 30;

// The list itself: "This week", "Later in December", then a heading a month.
// `onRetry` set: some of the events did not load. With nothing to show that is a load error, never "nothing coming up";
// with some to show, the list says what is missing above them.
export const EventsSections = ({ items, loading, firstDayOfWeek, filtered, onRetry }: { items: EventListItem[]; loading: boolean; firstDayOfWeek: number; filtered?: boolean; onRetry?: () => void }) => {
  const now = new Date();
  const [shown, setShown] = React.useState(PAGE);
  if (loading) {
    return (
      <Box aria-busy="true" data-testid="events-loading" sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <Skeleton variant="text" width={96} height={16} />
        {[0, 1, 2].map((i) => <EventRowSkeleton key={i} />)}
      </Box>
    );
  }
  const failedNote = onRetry && <Box data-testid="events-load-error" sx={{ bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", p: "16px" }}><LoadErrorAlert onRetry={onRetry} /></Box>;
  if (items.length === 0) {
    if (failedNote) return failedNote;
    return filtered
      ? <EventsEmpty title={Locale.label("mobile.events.emptyFilterTitle")} body={Locale.label("mobile.events.emptyFilterBody")} />
      : <EventsEmpty title={Locale.label("mobile.events.emptyTitle")} body={Locale.label("mobile.events.emptyBody")} />;
  }
  return (
    <>
      {failedNote}
      {groupUpcoming(items.slice(0, shown), now, firstDayOfWeek).map((section) => (
        <Box component="section" key={section.key} data-testid={`events-section-${section.kind}`} aria-labelledby={`events-h-${section.key}`} sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <EventLabel id={`events-h-${section.key}`}>{sectionTitle(section, now)}</EventLabel>
          {section.items.map((item) => <EventRowCard key={item.key} item={item} testId={`me-item-${item.kind}`} />)}
        </Box>
      ))}
      {items.length > shown && (
        <Button variant="outlined" fullWidth data-testid="events-more" onClick={() => setShown((n) => n + PAGE)} sx={{ minHeight: 48, fontSize: 15, fontWeight: 600 }}>{Locale.label("mobile.events.showMore")}</Button>
      )}
    </>
  );
};

// Figma "Fewer / number / More": 36px rings as drawn, inside 44px buttons.
export const CountStepper = ({ value, onChange, min = 0, max = 99, disabled, label, testId }: { value: number; onChange: (n: number) => void; min?: number; max?: number; disabled?: boolean; label: string; testId: string }) => {
  const button = (delta: number, text: string, name: string, off: boolean) => (
    <Box
      component="button"
      type="button"
      aria-label={`${name}: ${label}`}
      data-testid={`${testId}-${delta < 0 ? "dec" : "add"}`}
      disabled={off}
      onClick={() => onChange(value + delta)}
      sx={{ flex: "none", width: 44, height: 44, p: 0, border: 0, background: "none", cursor: off ? "default" : "pointer", fontFamily: "inherit", display: "grid", placeItems: "center", "&:disabled > span": { borderColor: tc.border, color: tc.disabled }, "&:focus-visible > span": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}
    >
      <Box component="span" aria-hidden sx={{ width: 36, height: 36, boxSizing: "border-box", borderRadius: "50%", border: `1px solid ${tc.control}`, bgcolor: tc.surface, color: tc.text, display: "grid", placeItems: "center", fontSize: 16, lineHeight: "24px", fontWeight: 600 }}>{text}</Box>
    </Box>
  );
  return (
    <Box sx={{ flex: "none", display: "flex", alignItems: "center", mr: "-4px" }}>
      {button(-1, "−", Locale.label("mobile.register.decrease"), !!disabled || value <= min)}
      <Typography component="span" data-testid={`${testId}-qty`} aria-live="polite" sx={{ width: 24, textAlign: "center", fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
      {button(1, "+", Locale.label("mobile.register.increase"), !!disabled || value >= max)}
    </Box>
  );
};
