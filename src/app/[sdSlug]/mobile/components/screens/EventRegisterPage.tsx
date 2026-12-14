"use client";

// Flock & Fund: the member event sign-up screen, built from the Figma design (event sign-up 55:285). Every request and
// body is the shared registration hook's (useEventRegistration); cancelling sends what My registrations sends.
import React, { useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, Checkbox, CircularProgress, IconButton, MenuItem, Select, Skeleton, TextField, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { ApiHelper, DateHelper, Locale } from "@churchapps/apphelper";
import { FormSubmissionEdit } from "@churchapps/apphelper/forms";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormSubmissionInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { navigateBack } from "../util";
import { formatMoney, useEventRegistration, type RegType, type RegistrationEvent } from "@/components/registration/useEventRegistration";
import { RegistrationPaymentForm } from "@/components/registration/RegistrationPaymentForm";
import { Sheet, StatusBadge, TextLink } from "../kit";
import { CALENDAR_ROUTE } from "../MobileAppBar";
import { CountStepper, EventLabel, EventRowCard, EventRowSkeleton, EventsEmpty } from "../EventsList";
import { useMyRegistrations } from "../../helpers/myRecords";
import { longDate, placesLeft, signUpState } from "../../helpers/memberEvents";

interface Props {
  eventId: string;
  config: ConfigurationInterface;
}

type LoadedEvent = RegistrationEvent & { location?: string; roomNames?: string[] };

const tc = mobileTheme.colors;
const cardSx = { bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", p: "12px", display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 } as const;
const bodySx = { fontSize: 15, lineHeight: "22px", color: tc.text } as const;
const captionSx = { fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary } as const;
const mainButtonSx = { minHeight: 52, fontSize: 15, lineHeight: "22px", fontWeight: 600, "&.Mui-disabled": { bgcolor: tc.surfaceVariant, color: tc.textSecondary } } as const;
const num = (v: number | string | null | undefined): number => (v == null || isNaN(Number(v)) ? 0 : Number(v));

const Card = ({ title, children, testId }: { title?: string; children: React.ReactNode; testId?: string }) => {
  const id = React.useId();
  return (
    <Box component="section" data-testid={testId} aria-labelledby={title ? id : undefined} sx={cardSx}>
      {title && <EventLabel id={id}>{title}</EventLabel>}
      {children}
    </Box>
  );
};

const ErrorBox = ({ children, testId }: { children: React.ReactNode; testId: string }) => (
  <Box role="alert" data-testid={testId} sx={{ p: "12px 16px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{children}</Box>
);

export const EventRegisterPage = ({ eventId, config }: Props) => {
  const router = useRouter();
  const userContext = useContext(UserContext);
  const churchId = config?.church?.id || "";
  const person = userContext?.userChurch?.person;
  // The login's userChurch.person carries only the id; the full profile (name, email) is userContext.person.
  const profile = userContext?.person;
  const personId = person?.id;
  const personName = person?.name?.display || userContext?.person?.name?.display
    || [person?.name?.first, person?.name?.last].filter(Boolean).join(" ") || "";
  const isLoggedIn = !!personId;

  const { data: eventData, isLoading: loading, isError: loadError } = useQuery<{ event: LoadedEvent | null; activeCount: number }>({
    queryKey: ["event-register", churchId, eventId],
    queryFn: async () => {
      const [eventResp, countResp] = await Promise.all([
        ApiHelper.getAnonymous(`/events/public/${churchId}/${eventId}`, "ContentApi"),
        ApiHelper.getAnonymous(`/registrations/event/${eventId}/count?churchId=${churchId}`, "ContentApi")
      ]);
      return { event: (eventResp as LoadedEvent) || null, activeCount: (countResp as { count?: number } | null)?.count || 0 };
    },
    enabled: !!churchId && !!eventId,
    retry: false
  });

  // A removed event comes back empty rather than as an error.
  const event = eventData?.event?.id ? eventData.event : null;
  const activeCount = eventData?.activeCount ?? 0;

  const reg = useEventRegistration({
    churchId,
    eventId,
    event: event || {},
    isLoggedIn,
    person: { id: personId, email: person?.contactInfo?.email || profile?.contactInfo?.email, firstName: person?.name?.first || profile?.name?.first, lastName: person?.name?.last || profile?.name?.last, householdId: profile?.householdId }
  });

  // The member's own sign-ups (the list Me, Home and My registrations already read) say whether this one is theirs to cancel.
  const { data: myRegistrations, isLoading: mineLoading } = useMyRegistrations(personId, isLoggedIn);
  const mine = (myRegistrations || []).find((r) => r.eventId === eventId && r.status !== "cancelled");

  // A new sign-up changes the status Home, Me and the group event cards show.
  const queryClient = useQueryClient();
  const registrationId = reg.registration?.id;
  useEffect(() => { if (registrationId) void queryClient.invalidateQueries({ queryKey: ["/registrations/person"] }); }, [registrationId, queryClient]);

  const state = event ? signUpState(event, activeCount, new Date()) : "unavailable";
  const isFull = state === "full" || state === "waitlist";
  const setAtCapacity = reg.setAtCapacity;
  useEffect(() => { setAtCapacity(isFull); }, [isFull, setAtCapacity]);

  // A message about a missing choice goes away as soon as the member changes something.
  const { setError, primaryTypeId, members, selectionQty, guestFirstName, guestLastName, guestEmail } = reg;
  useEffect(() => { setError(""); }, [setError, primaryTypeId, members, selectionQty, guestFirstName, guestLastName, guestEmail]);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const busy = useRef(false);

  const handleBack = () => navigateBack(router, CALENDAR_ROUTE);

  const signUp = async () => {
    // A second tap before the screen has redrawn must not send a second sign-up.
    if (busy.current) return;
    busy.current = true;
    try { await reg.continueFromOneScreen(); } finally { busy.current = false; }
  };

  const cancelSignUp = async () => {
    if (!mine?.id || busy.current) return;
    busy.current = true;
    setCancelError("");
    setCancelling(true);
    try {
      await ApiHelper.post("/registrations/" + mine.id + "/cancel", {}, "ContentApi");
      setCancelOpen(false);
      setCancelled(true);
      void queryClient.invalidateQueries({ queryKey: ["/registrations/person"] });
      void queryClient.invalidateQueries({ queryKey: ["registrations"] });
      void queryClient.invalidateQueries({ queryKey: ["event-register", churchId, eventId] });
    } catch {
      setCancelError(Locale.label("mobile.events.cancelFailed"));
    } finally {
      busy.current = false;
      setCancelling(false);
    }
  };

  const topBar = (
    // The way back is the arrow in the app's own top bar, so the drawing's top bar is only its title here.
    <Typography component="h1" sx={{ pt: { xs: "4px", md: 0 }, fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: tc.text }}>{Locale.label("mobile.events.signUpTitle")}</Typography>
  );

  const screen = (children: React.ReactNode, stateName: string) => (
    <Box data-testid="signup-screen" data-state={stateName} sx={{ px: { xs: "16px", md: 0 }, pb: "24px", display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 }}>
      {topBar}
      {children}
    </Box>
  );

  if (loading || (isLoggedIn && mineLoading)) {
    return screen(
      <Box aria-busy="true" sx={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <EventRowSkeleton />
        <Box><Skeleton variant="text" width="90%" height={22} /><Skeleton variant="text" width="60%" height={22} /></Box>
        <Skeleton variant="rounded" height={120} sx={{ borderRadius: "16px" }} />
        <Skeleton variant="rounded" height={52} sx={{ borderRadius: 999 }} />
      </Box>,
      "loading"
    );
  }

  const backButton = <Button variant="outlined" fullWidth onClick={handleBack} data-testid="signup-back-to-events" sx={mainButtonSx}>{Locale.label("mobile.events.backToEvents")}</Button>;

  if (loadError || !event) {
    return screen(<><EventsEmpty testId="signup-status" title={Locale.label("mobile.events.notFoundTitle")} body={Locale.label("mobile.events.notFoundBody")} />{backButton}</>, "notFound");
  }

  const now = new Date();
  const start = event.start ? new Date(event.start) : null;
  const end = event.end ? new Date(event.end) : null;
  const manyDays = !!start && !!end && !isNaN(end.getTime()) && end.toDateString() !== start.toDateString();
  const place = event.location || (event.roomNames || []).join(", ");
  const eventRow = start && !isNaN(start.getTime())
    ? <EventRowCard testId="signup-event" item={{ date: start, allDay: !!event.allDay, title: event.title || Locale.label("mobile.me.event"), extras: [manyDays ? Locale.label("mobile.events.until").replace("{}", longDate(end as Date, now, DateHelper.locale)) : undefined, place] }} />
    : <EventsEmpty testId="signup-event" title={event.title || Locale.label("mobile.me.event")} />;
  const description = event.description?.trim()
    ? <Typography data-testid="signup-description" sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{event.description.trim()}</Typography>
    : null;
  const details = <>{eventRow}{description}</>;
  const statusCard = (title: string, body: string) => screen(<>{details}<EventsEmpty testId="signup-status" title={title} body={body} />{backButton}</>, state);

  if (!event.registrationEnabled) return statusCard(Locale.label("mobile.events.unavailableTitle"), Locale.label("mobile.events.unavailableBody"));

  if (reg.step === "confirm" && reg.registration) {
    const r = reg.registration;
    const waitlisted = r.status === "waitlisted";
    const pending = r.status === "pending";
    const balance = num(r.totalAmount) - num(r.amountPaid);
    return screen(
      <>
        {eventRow}
        <Box data-testid="signup-done" sx={{ ...cardSx, p: "24px 20px", gap: 0, textAlign: "center" }}>
          <Typography component="h2" sx={{ fontFamily: mobileTheme.fonts.serif, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-0.25px", color: tc.text }}>
            {waitlisted ? Locale.label("mobile.events.waitTitle") : pending ? Locale.label("mobile.events.pendingTitle") : Locale.label("mobile.events.doneTitle")}
          </Typography>
          <Typography sx={{ mt: "8px", fontSize: 15, lineHeight: "22px", color: tc.textSecondary, overflowWrap: "anywhere" }}>
            {waitlisted ? Locale.label("mobile.events.waitBody") : pending ? Locale.label("mobile.events.pendingBody") : Locale.label("mobile.events.doneBody").replace("{}", event.title || "")}
          </Typography>
          {pending && balance > 0 && (
            <Typography sx={{ mt: "8px", ...bodySx }}>{Locale.label("mobile.registrations.balanceOf").replace("{}", formatMoney(balance)).replace("{}", formatMoney(r.totalAmount))}</Typography>
          )}
          {num(r.totalAmount) > 0 && !pending && (
            <Typography sx={{ mt: "8px", ...captionSx }}>{Locale.label("registration.payment.total")}: {formatMoney(num(r.amountPaid))} / {formatMoney(r.totalAmount)}</Typography>
          )}
          {r.members && r.members.length > 0 && (
            <Box data-testid="signup-done-people" sx={{ mt: "16px", pt: "16px", borderTop: `1px solid ${tc.border}`, textAlign: "left", display: "flex", flexDirection: "column", gap: "4px" }}>
              <EventLabel component="h3">{Locale.label("mobile.events.whoIsSignedUp")}</EventLabel>
              {r.members.map((m, i) => <Typography key={i} sx={bodySx}>{`${m.firstName || ""} ${m.lastName || ""}`.trim()}</Typography>)}
            </Box>
          )}
          <Button variant="contained" fullWidth onClick={handleBack} data-testid="signup-done-button" sx={{ ...mainButtonSx, mt: "20px" }}>{Locale.label("mobile.screens.done")}</Button>
        </Box>
      </>,
      "done"
    );
  }

  if (cancelled) {
    return screen(<>{details}<EventsEmpty testId="signup-cancelled" title={Locale.label("mobile.events.cancelledTitle")} body={Locale.label("mobile.events.cancelledBody")} />{backButton}</>, "cancelled");
  }

  if (mine || reg.selfAlreadyRegistered) {
    const waitlisted = mine?.status === "waitlisted";
    const pending = mine?.status === "pending";
    const balance = mine && !waitlisted ? Math.round((num(mine.totalAmount) - num(mine.amountPaid)) * 100) / 100 : 0;
    const names = (mine?.members || []).map((m) => `${m.firstName || ""} ${m.lastName || ""}`.trim()).filter(Boolean);
    const canCancel = !!mine?.id && event.allowSelfCancel !== false;
    return screen(
      <>
        {details}
        <Card testId="signup-mine">
          <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Typography component="h2" sx={{ flex: 1, minWidth: 0, fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>{waitlisted ? Locale.label("mobile.events.waitTitle") : Locale.label("mobile.events.doneTitle")}</Typography>
            <StatusBadge tone={waitlisted || pending ? "warn" : "ok"} dot={!waitlisted && !pending}>
              {waitlisted ? Locale.label("mobile.events.onTheList") : pending ? Locale.label("mobile.registrations.statusPending") : Locale.label("mobile.events.signedUpBadge")}
            </StatusBadge>
          </Box>
          {names.length > 0 && (
            <Box data-testid="signup-mine-people" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {names.map((n, i) => <Typography key={i} sx={bodySx}>{n}</Typography>)}
            </Box>
          )}
          {waitlisted && <Typography sx={captionSx}>{Locale.label("mobile.events.waitBody")}</Typography>}
          {balance > 0 && <Typography data-testid="signup-mine-balance" sx={captionSx}>{Locale.label("mobile.events.balanceDue").replace("{}", formatMoney(balance, event.currency))}</Typography>}
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap", pt: "8px", pb: "4px" }}>
            <TextLink href="/mobile/registrations" data-testid="signup-all-mine">{Locale.label("mobile.events.allMine")}</TextLink>
            {canCancel && <TextLink danger onClick={() => { setCancelError(""); setCancelOpen(true); }} data-testid="signup-cancel">{Locale.label("mobile.events.cancel")}</TextLink>}
          </Box>
        </Card>
        <Sheet
          open={cancelOpen}
          onClose={() => { if (!cancelling) setCancelOpen(false); }}
          title={Locale.label("mobile.events.cancelTitle")}
          actions={(
            <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
              <Button variant="contained" color="error" fullWidth disabled={cancelling} onClick={cancelSignUp} data-testid="signup-cancel-yes" sx={{ minHeight: 48 }}>
                {cancelling ? <><CircularProgress size={18} color="inherit" sx={{ mr: "10px" }} />{Locale.label("mobile.events.cancelling")}</> : Locale.label("mobile.events.cancelYes")}
              </Button>
              <Button variant="outlined" fullWidth disabled={cancelling} onClick={() => setCancelOpen(false)} data-testid="signup-cancel-keep" sx={{ minHeight: 48 }}>{Locale.label("mobile.events.cancelKeep")}</Button>
            </Box>
          )}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {cancelError && <ErrorBox testId="signup-cancel-error">{cancelError}</ErrorBox>}
            <Typography sx={{ ...bodySx, color: tc.textSecondary }}>{Locale.label("mobile.events.cancelBody")}</Typography>
          </Box>
        </Sheet>
      </>,
      "mine"
    );
  }

  if (state === "notYet") return statusCard(Locale.label("mobile.events.notYetTitle"), Locale.label("mobile.events.notYetBody").replace("{}", longDate(event.registrationOpenDate as Date, now, DateHelper.locale)));
  if (state === "closed") {
    return statusCard(Locale.label("mobile.events.closedTitle"), event.registrationCloseDate
      ? Locale.label("mobile.events.closedOn").replace("{}", longDate(event.registrationCloseDate, now, DateHelper.locale))
      : Locale.label("mobile.events.closedBody"));
  }
  if (state === "full") return statusCard(Locale.label("mobile.events.fullTitle"), Locale.label("mobile.events.fullBody").replace("{}", String(event.capacity)));

  const backToForm = () => reg.setStep("info");

  if (reg.step === "payment") {
    return screen(
      <>
        {eventRow}
        <Card title={Locale.label("mobile.events.payment")} testId="signup-payment">
          <RegistrationPaymentForm
            churchId={churchId}
            personId={isLoggedIn ? personId : undefined}
            personEmail={isLoggedIn ? person?.contactInfo?.email || profile?.contactInfo?.email : reg.guestEmail}
            personName={`${reg.primaryFirstName} ${reg.primaryLastName}`.trim()}
            amount={reg.total}
            currency={event.currency}
            summaryLines={reg.summaryLines}
            subtotal={reg.subtotal}
            discountAmount={reg.discountAmount}
            couponCode={reg.couponCode}
            setCouponCode={reg.setCouponCode}
            appliedCoupon={reg.appliedCoupon}
            couponError={reg.couponError}
            applyCoupon={reg.applyCoupon}
            removeCoupon={reg.removeCoupon}
            onPay={(p) => reg.submit(p)}
            onFinalized={(result) => reg.finishConfirm(result)}
            onBack={backToForm}
            onPayLater={() => reg.submit({ payLater: true })}
            allowPayLater={!!event.allowPayLater}
            dueNow={reg.dueNow}
          />
        </Card>
      </>,
      "payment"
    );
  }

  if (reg.step === "questions") {
    return screen(
      <>
        {eventRow}
        <Card title={Locale.label("mobile.events.questions")} testId="signup-questions">
          {reg.error && <ErrorBox testId="signup-error">{reg.error}</ErrorBox>}
          <FormSubmissionEdit
            churchId={churchId}
            addFormId=""
            unRestrictedFormId={reg.unRestrictedFormId}
            contentType="event"
            contentId={eventId}
            formSubmissionId=""
            personId={personId}
            updatedFunction={(fs?: FormSubmissionInterface) => reg.handleFormSaved(fs)}
            cancelFunction={backToForm}
            showHeader={false}
            noBackground={true}
          />
        </Card>
      </>,
      "questions"
    );
  }

  const typeLabel = (t: RegType) => {
    const price = t.price != null && t.price > 0 ? ` (${formatMoney(t.price, event.currency)})` : "";
    const soldOut = t.remainingCapacity != null && t.remainingCapacity <= 0 ? ` - ${Locale.label("registration.soldOut")}` : "";
    return `${t.name}${price}${soldOut}`;
  };
  const typeSelect = (value: string, onChange: (v: string) => void, testId: string, who: string) => (
    <Select fullWidth size="small" displayEmpty value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId} disabled={reg.isSubmitting} inputProps={{ "aria-label": `${Locale.label("mobile.events.comingAs")}: ${who}` }} sx={{ borderRadius: "10px", bgcolor: tc.surface, "& .MuiSelect-select": { minHeight: "44px !important", boxSizing: "border-box", display: "flex", alignItems: "center", py: 0 } }}>
      <MenuItem value="" disabled>{`${Locale.label("mobile.events.comingAs")}: ${Locale.label("mobile.events.chooseKind").toLowerCase()}`}</MenuItem>
      {reg.types.map((t) => (<MenuItem key={t.id} value={t.id} disabled={t.remainingCapacity != null && t.remainingCapacity <= 0}>{typeLabel(t)}</MenuItem>))}
    </Select>
  );
  const personRow = (name: React.ReactNode, control: React.ReactNode, testId?: string) => (
    <Box component="label" data-testid={testId} sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 44, cursor: "pointer" }}>
      <Typography component="span" sx={{ flex: 1, minWidth: 0, ...bodySx, overflowWrap: "anywhere" }}>{name}</Typography>
      {control}
    </Box>
  );
  const note = (text: string, testId: string) => <Typography component="span" data-testid={testId} sx={{ ...captionSx, ml: "6px" }}>· {text}</Typography>;
  const checkboxSx = { mr: "-9px", "&.Mui-disabled": { color: tc.disabled } } as const;
  const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: "10px", bgcolor: tc.surface } } as const;

  const people = 1 + reg.members.length;
  const isFreeEvent = reg.types.every((t) => num(t.price) <= 0) && reg.selections.every((s) => num(s.price) <= 0);
  const goesOn = !!event.formId || (reg.needsPayment && state !== "waitlist");
  const buttonLabel = goesOn ? Locale.label("mobile.events.continue")
    : state === "waitlist" ? Locale.label("mobile.events.joinWaitlist")
      : people > 1 ? Locale.label("mobile.events.signUpMany").replace("{}", String(people)) : Locale.label("mobile.events.signUp");
  const left = placesLeft(event, activeCount);
  const footnote = [
    isFreeEvent ? Locale.label("mobile.events.free") : reg.total > 0 ? Locale.label("mobile.events.totalNow").replace("{}", formatMoney(reg.total, event.currency)) : "",
    event.registrationCloseDate ? Locale.label("mobile.events.closes").replace("{}", longDate(event.registrationCloseDate, now, DateHelper.locale)) : ""
  ].filter(Boolean).join(" ");

  return screen(
    <>
      {details}

      {!isLoggedIn && (
        <Card title={Locale.label("mobile.events.yourDetails")} testId="signup-guest">
          <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", pt: "4px" }}>
            <Box sx={{ display: "flex", gap: "8px" }}>
              <TextField label={Locale.label("person.firstName")} autoComplete="given-name" value={reg.guestFirstName} onChange={(e) => reg.setGuestFirstName(e.target.value)} fullWidth sx={fieldSx} />
              <TextField label={Locale.label("person.lastName")} autoComplete="family-name" value={reg.guestLastName} onChange={(e) => reg.setGuestLastName(e.target.value)} fullWidth sx={fieldSx} />
            </Box>
            <TextField label={Locale.label("person.email")} type="email" autoComplete="email" value={reg.guestEmail} onChange={(e) => reg.setGuestEmail(e.target.value)} fullWidth sx={fieldSx} />
            <TextField label={Locale.label("mobile.screens.phoneOptional")} type="tel" autoComplete="tel" value={reg.guestPhone} onChange={(e) => reg.setGuestPhone(e.target.value)} fullWidth sx={fieldSx} />
            {reg.hasTypes && typeSelect(reg.primaryTypeId, reg.setPrimaryTypeId, "primary-type", Locale.label("mobile.events.youCapital"))}
            <Box><TextLink href={`/mobile/login?returnUrl=${encodeURIComponent(`/mobile/register/${eventId}`)}`} data-testid="signup-sign-in">{Locale.label("mobile.events.haveAccount")}</TextLink></Box>
          </Box>
        </Card>
      )}

      <Card title={Locale.label("mobile.events.whosComing")} testId="signup-who">
        <Box data-testid="household-members" sx={{ display: "flex", flexDirection: "column" }}>
          {isLoggedIn && (
            <>
              {personRow(<>{personName || Locale.label("mobile.events.youCapital")}{note(Locale.label("mobile.events.you"), "signup-self")}</>, <Checkbox checked disabled sx={checkboxSx} slotProps={{ input: { "aria-label": personName } }} />)}
              {reg.hasTypes && <Box sx={{ pb: "8px" }}>{typeSelect(reg.primaryTypeId, reg.setPrimaryTypeId, "primary-type", personName)}</Box>}
            </>
          )}
          {reg.householdMembers.map((hm) => {
            const registered = reg.isAlreadyRegistered(hm.id);
            const checked = reg.isHouseholdMemberSelected(hm.id);
            const selected = reg.members.find((m) => m.personId === hm.id);
            const name = `${hm.firstName} ${hm.lastName}`.trim();
            return (
              <Box key={hm.id}>
                {personRow(
                  <>{name}{registered && note(Locale.label("mobile.events.signedUpBadge"), `household-registered-${hm.id}`)}</>,
                  <Checkbox checked={checked || registered} disabled={registered || reg.isSubmitting} onChange={() => reg.toggleHouseholdMember(hm)} data-testid={`household-member-${hm.id}`} sx={checkboxSx} />
                )}
                {checked && reg.hasTypes && selected && (
                  <Box sx={{ pb: "8px" }}>{typeSelect(selected.registrationTypeId || "", (v) => reg.updateMember(reg.members.indexOf(selected), "registrationTypeId", v), `household-type-${hm.id}`, name)}</Box>
                )}
              </Box>
            );
          })}
        </Box>

        {reg.members.map((member, idx) => (member.personId ? null : (
          <Box key={idx} data-testid={`signup-extra-${idx}`} sx={{ display: "flex", flexDirection: "column", gap: "8px", pt: "4px" }}>
            <Box sx={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <TextField label={Locale.label("person.firstName")} value={member.firstName} onChange={(e) => reg.updateMember(idx, "firstName", e.target.value)} fullWidth sx={fieldSx} />
              <TextField label={Locale.label("person.lastName")} value={member.lastName} onChange={(e) => reg.updateMember(idx, "lastName", e.target.value)} fullWidth sx={fieldSx} />
              <IconButton aria-label={Locale.label("mobile.events.removePerson")} onClick={() => reg.removeMember(idx)} disabled={reg.isSubmitting} sx={{ flex: "none", width: 44, height: 44, mr: "-10px", color: tc.textSecondary }}><CloseIcon fontSize="small" /></IconButton>
            </Box>
            {reg.hasTypes && typeSelect(member.registrationTypeId || "", (v) => reg.updateMember(idx, "registrationTypeId", v), `member-type-${idx}`, `${member.firstName} ${member.lastName}`.trim() || Locale.label("mobile.events.addSomeone"))}
          </Box>
        )))}

        <Box sx={{ pt: "8px", pb: "4px" }}>
          <TextLink onClick={reg.addMember} disabled={reg.members.length >= 10 || reg.isSubmitting} data-testid="signup-add-person"><PersonAddIcon sx={{ fontSize: 18 }} />{Locale.label("mobile.events.addSomeone")}</TextLink>
        </Box>
        {!!event.capacity && (
          <Typography data-testid="signup-places" sx={{ ...captionSx, borderTop: `1px solid ${tc.border}`, pt: "8px" }}>
            {Locale.label("mobile.events.placesTaken").replace("{}", String(activeCount)).replace("{}", String(event.capacity))}
            {left != null && left > 0 && left <= 10 ? ` · ${left === 1 ? Locale.label("mobile.events.placesLeftOne") : Locale.label("mobile.events.placesLeft").replace("{}", String(left))}` : ""}
          </Typography>
        )}
      </Card>

      {reg.hasSelections && (
        <Card title={Locale.label("mobile.events.extras")} testId="signup-extras">
          {reg.selections.map((s) => {
            const soldOut = s.remainingCapacity != null && s.remainingCapacity <= 0;
            const qty = reg.selectionQty[s.id] || 0;
            const detail = [
              s.price != null && s.price > 0 ? formatMoney(s.price, event.currency) : Locale.label("registration.free"),
              s.description,
              soldOut ? Locale.label("registration.soldOut") : s.remainingCapacity != null ? Locale.label("registration.remaining").replace("{}", String(s.remainingCapacity)) : ""
            ].filter(Boolean).join(" · ");
            return (
              <Box key={s.id} sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 44, opacity: soldOut ? 0.6 : 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ ...bodySx, overflowWrap: "anywhere" }}>{s.name}</Typography>
                  <Typography sx={{ ...captionSx, overflowWrap: "anywhere" }}>{detail}</Typography>
                </Box>
                <CountStepper value={qty} onChange={(n) => reg.setQuantity(s.id, n)} max={s.maxQuantity ?? 99} disabled={soldOut || reg.isSubmitting} label={s.name} testId={`sel-${s.id}`} />
              </Box>
            );
          })}
        </Card>
      )}

      {state === "waitlist" && (
        <Box data-testid="signup-waitlist-note" sx={{ p: "12px 16px", borderRadius: "16px", bgcolor: tc.goldBg, color: tc.text, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{Locale.label("mobile.events.waitlistNote")}</Box>
      )}

      <Box sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {reg.error && <ErrorBox testId="signup-error">{reg.error}</ErrorBox>}
        <Button type="button" variant="contained" fullWidth disabled={reg.isSubmitting} onClick={signUp} data-testid="signup-submit" sx={mainButtonSx}>
          {reg.isSubmitting ? <><CircularProgress size={18} color="inherit" sx={{ mr: "10px" }} />{Locale.label("mobile.events.sending")}</> : buttonLabel}
        </Button>
        {footnote && <Typography data-testid="signup-footnote" sx={{ ...captionSx, textAlign: "center" }}>{footnote}</Typography>}
      </Box>
    </>,
    state
  );
};
