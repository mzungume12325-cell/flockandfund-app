"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Box, Button, Container, Typography } from "@mui/material";
import { MarkdownPreviewLight } from "@churchapps/apphelper/markdown";
import { EventHelper } from "@churchapps/helpers";
import type { EventInterface } from "@churchapps/helpers";
import { zoneNote } from "@/helpers/churchZone";
import { nextOccurrence, seriesRule, timeRange } from "@/helpers/EventOccurrences";

export interface EventPageLabels { allEvents: string; when: string; where: string; register: string; addToCalendar: string; }

// Labels come from the server page: the client Locale loads asynchronously and would flash raw keys.
// timeZone is the church's, so the server and every visitor print the same date and time; next is the repeating event's next date.
interface Props {
  event: EventInterface & { roomNames?: string[]; photoUrl?: string; location?: string };
  icsUrl: string;
  labels: EventPageLabels;
  locale: string;
  timeZone?: string;
  next?: { start: string; end: string };
}

const longDate = (d: Date, locale: string, timeZone?: string) => d.toLocaleDateString(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone });

export const EventPageContent = ({ event, icsUrl, labels, locale, timeZone, next: serverNext }: Props) => {
  const [when, setWhen] = useState({ start: new Date(serverNext?.start || event.start || ""), end: new Date(serverNext?.end || event.end || event.start || "") });
  const [ruleText, setRuleText] = useState("");
  // With no church time zone the server would print its own; show the date once the page is running in the visitor's.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  const canTellTime = !!timeZone || hydrated;

  useEffect(() => {
    EventHelper.ensureInitialized().then(() => {
      const next = nextOccurrence(event, timeZone);
      if (next) setWhen({ start: next.start, end: next.end });
      if (event.recurrenceRule) {
        try {
          const text = seriesRule(event, timeZone).toText();
          setRuleText(text.charAt(0).toUpperCase() + text.slice(1));
        } catch { setRuleText(""); }
      }
    });
  }, [event, timeZone]);

  // A visitor elsewhere sees which clock this is; the tiles and the sign-up page print their own.
  const times = event.allDay || !canTellTime ? "" : timeRange(when.start, when.end, locale, timeZone) + (hydrated ? zoneNote(when.start, locale, timeZone) : "");
  const dateLine = [canTellTime && longDate(when.start, locale, timeZone), times].filter(Boolean).join(" · ");
  const whenText = ruleText ? [ruleText, times].filter(Boolean).join(", ") : dateLine;
  const rooms = (event.roomNames || []).join(", ");

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Link href="/events" data-testid="event-back-link" style={{ display: "inline-block", color: "var(--accent, #2A6F97)", textDecoration: "none", marginBottom: 14 }}>← {labels.allEvents}</Link>
      {event.photoUrl && <Box component="img" src={event.photoUrl} alt={event.title || ""} data-testid="event-photo" sx={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 3, display: "block" }} />}
      <Box sx={{ display: "grid", gap: { xs: 3, md: 6 }, gridTemplateColumns: { xs: "1fr", md: "1fr 320px" }, pt: 3.5, pb: 6 }}>
        <Box>
          <Typography variant="h3" component="h1" sx={{ fontWeight: 700, fontSize: { xs: "1.75rem", md: "2.125rem" }, mb: 1 }}>{event.title}</Typography>
          <Typography sx={{ color: "primary.main", fontWeight: 500, fontSize: 18, mb: 2.5 }} data-testid="event-date-line">{dateLine}</Typography>
          <Box sx={{ lineHeight: 1.55, "& p": { mt: 0, mb: 1.75 }, "& ul, & ol": { mt: 0, mb: 1.75, pl: 2.75 } }}>
            <MarkdownPreviewLight value={event.description || ""} />
          </Box>
        </Box>
        <Box component="aside" sx={{ border: "1px solid", borderColor: "divider", borderRadius: 3, p: 2.75, height: "fit-content", boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
          <Typography sx={{ display: "flex", gap: 1.25, fontSize: 15, mb: 1.5 }} data-testid="event-when"><b>{labels.when}</b><span>{whenText}</span></Typography>
          {(event.location || rooms) && (
            <Typography sx={{ display: "flex", gap: 1.25, fontSize: 15, mb: 1.5 }} data-testid="event-where">
              <b>{labels.where}</b>
              <Box component="span" sx={{ display: "flex", flexDirection: "column" }}>
                {event.location && <span data-testid="event-location">{event.location}</span>}
                {rooms && <span data-testid="event-rooms">{rooms}</span>}
              </Box>
            </Typography>
          )}
          {event.registrationEnabled && <Button component={Link} href={"/register/" + event.id} variant="contained" fullWidth sx={{ mt: 1, mb: 1.25, py: 1.25 }} data-testid="event-register-button">{labels.register}</Button>}
          <Typography component="a" href={icsUrl} download={(event.title || "event") + ".ics"} data-testid="event-add-to-calendar" sx={{ display: "block", textAlign: "center", color: "var(--accent, #2A6F97)", fontSize: 15, mt: 1 }}>{labels.addToCalendar}</Typography>
        </Box>
      </Box>
    </Container>
  );
};
