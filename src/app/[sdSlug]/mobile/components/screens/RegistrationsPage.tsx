"use client";

// Flock & Fund: My sign-ups, built from the Figma design (my sign-ups 92:221, none yet 92:326): a card for each sign-up
// coming up with what is owed, the questions still to answer, Change and Cancel sign-up; past ones as rows below.
// What it asks of the server is what the stock screen asked (scripts/fixtures/member-rest-stock-requests.json).
import React, { Suspense, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Box, Button, Icon, IconButton, MenuItem, Select, Skeleton, TextField, Typography } from "@mui/material";
import { ApiHelper, DateHelper, Locale, UserHelper } from "@churchapps/apphelper";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FormSubmissionEdit } from "@churchapps/apphelper/forms";
import type { FormSubmissionInterface, RegistrationInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { BackVerb, PageHead, QuietEmpty, Sheet, useSliceView } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, screenSx } from "../ListCard";
import { CALENDAR_ROUTE } from "../MobileAppBar";
import { apiPut, formatMoney, type RegType, type RegSelection, type RegistrationEvent, type RegistrationResult } from "@/components/registration/useEventRegistration";
import { RegistrationPaymentForm } from "@/components/registration/RegistrationPaymentForm";
import { balanceDue, needsAnswers, signUpState, splitSignUps, type SignUpState } from "../../helpers/memberRest";
import { dotLine } from "../../helpers/memberMe";

interface Props {
  config: ConfigurationInterface;
}

const tc = mobileTheme.colors;
const num = (v: number | string | null | undefined): number => (v == null || isNaN(Number(v)) ? 0 : Number(v));
const PAST_TEASERS = 3;

// The edit sheet reads only the member names/types and selection quantities of the full registration.
interface EditableRegistration {
  members?: { firstName: string; lastName: string; registrationTypeId?: string }[];
  selectionChoices?: { selectionId: string; quantity?: number }[];
}

const STATE_WORDS: Record<SignUpState, [string, "ok" | "warn" | "neu" | "bad"]> = {
  balance: ["registration.mine.balanceLabel", "warn"],
  registered: ["mobile.registrations.stateSignedUp", "ok"],
  pending: ["mobile.registrations.statePending", "neu"],
  waitlisted: ["mobile.registrations.stateWaitlisted", "neu"],
  cancelled: ["mobile.registrations.statusCancelled", "bad"]
};

/** Figma "Badge": a small rounded word on a tint. */
const StateBadge = ({ state }: { state: SignUpState }) => {
  const [key, tone] = STATE_WORDS[state];
  const colors = { ok: [tc.successBg, tc.success], warn: [tc.goldBg, tc.goldText], neu: [tc.neutralBg, tc.textSecondary], bad: [tc.errorBg, tc.error] }[tone];
  return (
    <Box component="span" data-testid="signup-state" data-state={state} sx={{ flex: "none", display: "inline-flex", alignItems: "center", height: 20, px: "8px", borderRadius: "999px", bgcolor: colors[0], color: colors[1], fontSize: 12, lineHeight: "16px", fontWeight: 600, whiteSpace: "nowrap" }}>
      {Locale.label(key)}
    </Box>
  );
};

const linkButtonSx = { minHeight: 44, px: "12px", fontSize: 15, fontWeight: 600 } as const;

const RegistrationsPageInner = ({ config: _config }: Props) => {
  const context = useContext(UserContext);
  const personId = context?.person?.id || context?.userChurch?.person?.id || UserHelper.currentUserChurch?.person?.id;
  const churchId = _config?.church?.id || "";
  const queryClient = useQueryClient();
  const [view] = useSliceView();
  const [cancelReg, setCancelReg] = useState<RegistrationInterface | null>(null);
  const [cancelError, setCancelError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const cancelBusy = useRef(false);
  const [payReg, setPayReg] = useState<RegistrationInterface | null>(null);
  const [editReg, setEditReg] = useState<RegistrationInterface | null>(null);
  const [answerReg, setAnswerReg] = useState<RegistrationInterface | null>(null);

  const { data: registrations = null, isError, refetch: retry } = useQuery<RegistrationInterface[]>({
    queryKey: ["registrations", personId],
    queryFn: async () => {
      const data = await ApiHelper.get("/registrations/person/" + personId, "ContentApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: !!personId,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true
  });

  const refetch = () => queryClient.invalidateQueries({ queryKey: ["registrations", personId] });

  const closeCancel = () => { if (cancelBusy.current) return; setCancelReg(null); setCancelError(""); };
  const handleCancel = async () => {
    if (!cancelReg?.id || cancelBusy.current) return;
    cancelBusy.current = true;
    setCancelling(true);
    setCancelError("");
    try {
      await ApiHelper.post("/registrations/" + cancelReg.id + "/cancel", {}, "ContentApi");
      cancelBusy.current = false;
      setCancelReg(null);
      refetch();
    } catch {
      setCancelError(Locale.label("mobile.screens.unableToSaveChanges"));
    } finally {
      cancelBusy.current = false;
      setCancelling(false);
    }
  };

  const currencyOf = (reg: RegistrationInterface) => (reg.event as RegistrationEvent | undefined)?.currency;
  const money = (reg: RegistrationInterface, n: number) => formatMoney(n, currencyOf(reg));
  const whenLine = (reg: RegistrationInterface) => {
    const start = reg.event?.start ? new Date(reg.event.start) : null;
    const day = start ? start.toLocaleDateString(DateHelper.locale, { weekday: "short", month: "short", day: "numeric" }) : "";
    const time = start ? start.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" }) : "";
    const names = (reg.members || []).map((m) => [m.firstName, m.lastName].filter(Boolean).join(" ")).filter(Boolean).join(", ");
    return dotLine([day, time, names]);
  };

  // Figma "Sign-up" card: name, when and who, the state; then what is owed, the questions, Change and Cancel sign-up.
  const signUpCard = (reg: RegistrationInterface) => {
    const state = signUpState(reg);
    const isCancelled = state === "cancelled";
    const total = num(reg.totalAmount);
    const paid = num(reg.amountPaid);
    const balance = balanceDue(reg);
    const owes = state === "balance";
    const answers = needsAnswers(reg);
    const canCancel = !isCancelled && (reg.event as RegistrationEvent | undefined)?.allowSelfCancel !== false;
    const title = reg.event?.title || Locale.label("mobile.group.event");
    return (
      <Box key={reg.id} component="article" data-testid="signup-card" data-id={reg.id} aria-label={title} sx={{ ...cardSx, overflow: "hidden", display: "flex", flexDirection: "column", opacity: isCancelled ? 0.75 : 1 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: "8px", p: "12px 12px 8px" }}>
          <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
            <Typography component="h3" sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere", m: 0 }}>{title}</Typography>
            <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{whenLine(reg)}</Typography>
          </Box>
          <StateBadge state={state} />
        </Box>
        {owes && (
          <Box data-testid="signup-balance" sx={{ mx: "12px", p: "12px", borderRadius: "12px", bgcolor: tc.goldBg, display: "flex", flexDirection: "column", gap: "2px" }}>
            <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.registrations.stillToPay").replace("{}", money(reg, balance))}</Typography>
            <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label("mobile.registrations.paidOf").replace("{}", money(reg, paid)).replace("{}", money(reg, total))}</Typography>
          </Box>
        )}
        {!owes && !isCancelled && total > 0 && (
          <Typography sx={{ px: "12px", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label("mobile.registrations.paidAll").replace("{}", money(reg, total))}</Typography>
        )}
        {(state === "waitlisted" || state === "pending") && (
          <Typography sx={{ px: "12px", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{Locale.label(state === "waitlisted" ? "mobile.registrations.waitlistNote" : "mobile.registrations.pendingNote")}</Typography>
        )}
        {(owes || answers) && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px", p: "12px 12px 4px" }}>
            {owes && <Button variant="contained" onClick={() => setPayReg(reg)} data-testid={`pay-${reg.id}`}>{Locale.label("mobile.registrations.payAmount").replace("{}", money(reg, balance))}</Button>}
            {answers && <Button variant={owes ? "outlined" : "contained"} onClick={() => setAnswerReg(reg)} data-testid={`answer-questions-${reg.id}`}>{Locale.label("registration.mine.answerQuestions")}</Button>}
          </Box>
        )}
        {!isCancelled && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "4px", px: "4px", mt: "8px", borderTop: `1px solid ${tc.border}` }}>
            <Button variant="text" onClick={() => setEditReg(reg)} data-testid={`edit-${reg.id}`} sx={{ ...linkButtonSx, color: tc.primary }}>{Locale.label("mobile.registrations.change")}</Button>
            {canCancel && <Button variant="text" onClick={() => setCancelReg(reg)} data-testid={`cancel-${reg.id}`} sx={{ ...linkButtonSx, color: tc.error }}>{Locale.label("mobile.registrations.cancelSignUp")}</Button>}
          </Box>
        )}
        {isCancelled && <Box sx={{ height: "4px" }} />}
      </Box>
    );
  };

  // A past sign-up with nothing left to do is a row; one with money owed or questions keeps its card.
  const stillToDo = (reg: RegistrationInterface) => signUpState(reg) === "balance" || needsAnswers(reg);
  const pastRow = (reg: RegistrationInterface) => {
    const start = reg.event?.start ? new Date(reg.event.start) : null;
    const state = signUpState(reg);
    const total = num(reg.totalAmount);
    const line = dotLine([
      start ? start.toLocaleDateString(DateHelper.locale, { weekday: "short", month: "short", day: "numeric" }) : "",
      state === "cancelled" ? Locale.label("mobile.registrations.statusCancelled") : total > 0 ? Locale.label("mobile.registrations.paidAll").replace("{}", money(reg, total)) : ""
    ]);
    return <ListRow key={reg.id} data-testid="signup-past-row" label={reg.event?.title || Locale.label("mobile.group.event")} line={line || " "} />;
  };
  const pastList = (items: RegistrationInterface[], more?: React.ReactNode) => (
    <>
      {items.filter(stillToDo).map(signUpCard)}
      {(more || items.some((r) => !stillToDo(r))) && <ListCard>{items.filter((r) => !stillToDo(r)).map(pastRow)}{more}</ListCard>}
    </>
  );

  const { upcoming, past } = splitSignUps(registrations || []);

  const sheets = (
    <>
      <Sheet
        open={!!cancelReg}
        onClose={closeCancel}
        title={Locale.label("mobile.registrations.cancelTitle")}
        actions={(
          <>
            <Button variant="outlined" onClick={closeCancel} disabled={cancelling}>{Locale.label("mobile.registrations.keepIt")}</Button>
            <Button variant="contained" color="error" onClick={handleCancel} disabled={cancelling} data-testid="cancel-yes">{Locale.label("mobile.registrations.cancelSignUp")}</Button>
          </>
        )}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text }}>{Locale.label("mobile.registrations.cancelBody").replace("{}", cancelReg?.event?.title || Locale.label("mobile.group.event"))}</Typography>
          {cancelError && <Notice tone="error" testId="cancel-error">{cancelError}</Notice>}
        </Box>
      </Sheet>

      <Sheet open={!!payReg} onClose={() => setPayReg(null)} title={Locale.label("registration.mine.completePayment")}>
        {payReg && (
          <Box data-testid="pay-sheet">
            <RegistrationPaymentForm
              churchId={churchId}
              personId={personId}
              personEmail={context?.person?.contactInfo?.email}
              personName={context?.person?.name?.display}
              amount={balanceDue(payReg)}
              currency={currencyOf(payReg)}
              summaryLines={[{ label: Locale.label("registration.mine.balanceLabel"), amount: balanceDue(payReg) }]}
              subtotal={balanceDue(payReg)}
              discountAmount={0}
              couponCode=""
              setCouponCode={() => { /* n/a */ }}
              appliedCoupon={null}
              couponError=""
              applyCoupon={() => { /* n/a */ }}
              removeCoupon={() => { /* n/a */ }}
              hideCoupon
              onPay={(p) => ApiHelper.post("/registrations/" + payReg.id + "/pay", p, "ContentApi")}
              onFinalized={() => { setPayReg(null); refetch(); }}
              onBack={() => setPayReg(null)}
            />
          </Box>
        )}
      </Sheet>

      {answerReg && (
        <AnswerQuestionsSheet
          registration={answerReg}
          churchId={churchId}
          personId={personId}
          onClose={() => setAnswerReg(null)}
          onSaved={() => { setAnswerReg(null); refetch(); }}
        />
      )}

      {editReg && (
        <EditRegistrationDialog
          registration={editReg}
          churchId={churchId}
          onClose={() => setEditReg(null)}
          onSaved={() => { setEditReg(null); refetch(); }}
        />
      )}
    </>
  );

  const lede = Locale.label("mobile.registrations.lede");

  if (view === "past") {
    return (
      <Box data-testid="signups-past" sx={screenSx}>
        <Box>
          <BackVerb label={Locale.label("mobile.registrations.backToSignUps")} href="/mobile/registrations" />
          <PageHead title={Locale.label("mobile.registrations.pastTitle")} sx={headSx} />
        </Box>
        {past.length === 0
          ? <Box sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.registrations.noPast")}</QuietEmpty></Box>
          : pastList(past)}
        {sheets}
      </Box>
    );
  }

  const loading = registrations === null && !isError;
  const failed = registrations === null && isError;
  const none = registrations !== null && registrations.length === 0;

  return (
    <Box data-testid="signups-screen" sx={screenSx}>
      <PageHead title={Locale.label("mobile.me.mySignUps")} lede={lede} sx={headSx} />

      {loading && (
        <Box data-testid="signups-loading" sx={{ ...cardSx, p: "12px" }}>
          {[0, 1].map((i) => <Box key={i} sx={{ py: "6px" }}><Skeleton variant="text" width="60%" height={22} /><Skeleton variant="text" width="40%" height={16} /></Box>)}
        </Box>
      )}
      {failed && (
        <Box data-testid="signups-load-error" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          <Notice tone="error">{Locale.label("mobile.registrations.loadError")}</Notice>
          <Button variant="outlined" onClick={() => retry()} data-testid="signups-retry">{Locale.label("mobile.sermons.tryAgain")}</Button>
        </Box>
      )}
      {none && (
        <Box data-testid="signups-empty" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
          <Typography component="h2" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text, m: 0 }}>{Locale.label("mobile.registrations.emptyTitle")}</Typography>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary }}>{Locale.label("mobile.registrations.emptyBody")}</Typography>
          <Button variant="outlined" component={Link} href={CALENDAR_ROUTE} data-testid="signups-see-events">{Locale.label("mobile.registrations.seeEvents")}</Button>
        </Box>
      )}

      {registrations !== null && registrations.length > 0 && (
        <ListSection title={Locale.label("mobile.me.comingUp")} testId="signups-upcoming">
          {upcoming.length === 0
            ? <Box sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
              <QuietEmpty>{Locale.label("mobile.registrations.noUpcoming")}</QuietEmpty>
              <Button variant="outlined" component={Link} href={CALENDAR_ROUTE}>{Locale.label("mobile.registrations.seeEvents")}</Button>
            </Box>
            : upcoming.map(signUpCard)}
        </ListSection>
      )}

      {past.length > 0 && (
        <ListSection title={Locale.label("mobile.screens.tabPast")} testId="signups-past-section">
          {pastList(past.slice(0, PAST_TEASERS), past.length > PAST_TEASERS
            ? <ListRow href="/mobile/registrations?view=past" data-testid="signups-all-past" label={Locale.label("mobile.registrations.allPastSignUps")} value={String(past.length)} chevron />
            : undefined)}
        </ListSection>
      )}
      {sheets}
    </Box>
  );
};

export const RegistrationsPage = (props: Props) => (
  <Suspense>
    <RegistrationsPageInner {...props} />
  </Suspense>
);

interface EditProps {
  registration: RegistrationInterface;
  churchId: string;
  onClose: () => void;
  onSaved: () => void;
}

const EditRegistrationDialog = ({ registration, churchId, onClose, onSaved }: EditProps) => {
  const eventId = registration.eventId;
  const [members, setMembers] = useState<{ firstName: string; lastName: string; registrationTypeId?: string }[]>([]);
  const [types, setTypes] = useState<RegType[]>([]);
  const [selections, setSelections] = useState<RegSelection[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const [full, t, s]: [EditableRegistration, RegType[], RegSelection[]] = await Promise.all([
        ApiHelper.get("/registrations/" + registration.id, "ContentApi"),
        ApiHelper.getAnonymous("/registrations/types/event/" + eventId + "?churchId=" + churchId, "ContentApi"),
        ApiHelper.getAnonymous("/registrations/selections/event/" + eventId + "?churchId=" + churchId, "ContentApi")
      ]);
      setTypes(Array.isArray(t) ? t : []);
      setSelections(Array.isArray(s) ? s : []);
      setMembers((full?.members || []).map((m) => ({ firstName: m.firstName, lastName: m.lastName, registrationTypeId: m.registrationTypeId || "" })));
      const q: Record<string, number> = {};
      for (const c of (full?.selectionChoices || [])) q[c.selectionId] = (q[c.selectionId] || 0) + num(c.quantity);
      setQty(q);
    })().catch(() => setError(Locale.label("registration.errors.registrationFailed")));
  }, [registration.id, eventId, churchId]);

  const hasTypes = types.length > 0;

  const updateMember = (i: number, field: "firstName" | "lastName" | "registrationTypeId", value: string) => {
    const next = [...members];
    next[i][field] = value;
    setMembers(next);
  };

  const save = async () => {
    setError("");
    setSaving(true);
    try {
      const body = {
        members: members.map((m) => ({ firstName: m.firstName.trim(), lastName: m.lastName.trim(), registrationTypeId: m.registrationTypeId || undefined })),
        selections: Object.entries(qty).filter(([, q]) => q > 0).map(([selectionId, quantity]) => ({ selectionId, quantity }))
      };
      const result = await apiPut("/registrations/" + registration.id, body, "ContentApi") as RegistrationResult | null;
      if (result?.error) {
        setError(result.status === "type-full" ? Locale.label("registration.errors.typeFull") : result.status === "selection-full" ? Locale.label("registration.errors.selectionFull") : result.error);
        return;
      }
      onSaved();
    } catch {
      setError(Locale.label("registration.errors.registrationFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={Locale.label("mobile.registrations.editTitle")}
      actions={(
        <>
          <Button variant="outlined" onClick={onClose}>{Locale.label("registration.back")}</Button>
          <Button variant="contained" onClick={save} disabled={saving} data-testid="edit-save">{Locale.label("common.save")}</Button>
        </>
      )}
    >
      <>
        {error && <Box sx={{ mb: 2 }}><Notice tone="error">{error}</Notice></Box>}
        {members.map((m, i) => (
          <Box key={i} sx={{ mb: 1.5 }}>
            <Box sx={{ display: "flex", gap: 1 }}>
              <TextField label={Locale.label("person.firstName")} value={m.firstName} onChange={(e) => updateMember(i, "firstName", e.target.value)} size="small" fullWidth />
              <TextField label={Locale.label("person.lastName")} value={m.lastName} onChange={(e) => updateMember(i, "lastName", e.target.value)} size="small" fullWidth />
            </Box>
            {hasTypes && (
              <Select fullWidth size="small" displayEmpty value={m.registrationTypeId || ""} onChange={(e) => updateMember(i, "registrationTypeId", e.target.value)} data-testid={`edit-member-type-${i}`} sx={{ mt: 1 }}>
                <MenuItem value="" disabled>{Locale.label("registration.selectType")}</MenuItem>
                {types.map((t) => (<MenuItem key={t.id} value={t.id}>{t.name}{t.price != null && t.price > 0 ? ` (${formatMoney(t.price)})` : ""}</MenuItem>))}
              </Select>
            )}
          </Box>
        ))}

        {selections.length > 0 && (
          <>
            <Typography sx={{ fontWeight: 600, mt: 2, mb: 1 }}>{Locale.label("registration.selections.title")}</Typography>
            {selections.map((s) => {
              const q = qty[s.id] || 0;
              const max = s.maxQuantity ?? 99;
              return (
                <Box key={s.id} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                  <Typography variant="body2">{s.name}{s.price != null && s.price > 0 ? ` (${formatMoney(s.price)})` : ""}</Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <IconButton sx={{ width: 44, height: 44 }} data-testid={`edit-sel-dec-${s.id}`} disabled={q <= 0} onClick={() => setQty({ ...qty, [s.id]: Math.max(0, q - 1) })}><Icon>remove</Icon></IconButton>
                    <Typography data-testid={`edit-sel-qty-${s.id}`}>{q}</Typography>
                    <IconButton sx={{ width: 44, height: 44 }} data-testid={`edit-sel-add-${s.id}`} disabled={q >= max} onClick={() => setQty({ ...qty, [s.id]: q + 1 })}><Icon>add</Icon></IconButton>
                  </Box>
                </Box>
              );
            })}
          </>
        )}
      </>
    </Sheet>
  );
};

interface AnswerProps {
  registration: RegistrationInterface;
  churchId: string;
  personId?: string;
  onClose: () => void;
  onSaved: () => void;
}

const AnswerQuestionsSheet = ({ registration, churchId, personId, onClose, onSaved }: AnswerProps) => {
  const formId = registration.event?.formId || "";
  const [available, setAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // The signup wizard skips restricted forms, so only offer the ones it would have asked.
    ApiHelper.get("/forms/standalone/" + formId + "?churchId=" + churchId, "MembershipApi")
      .then((form: { restricted?: boolean } | null) => setAvailable(!!form && !form.restricted))
      .catch(() => setAvailable(false));
  }, [formId, churchId]);

  const handleSaved = async (fs?: FormSubmissionInterface) => {
    if (!fs?.id) return;
    setError("");
    try {
      const result = await apiPut("/registrations/" + registration.id, { formSubmissionId: fs.id }, "ContentApi") as RegistrationResult | null;
      if (result?.error) {
        setError(result.error);
        return;
      }
      onSaved();
    } catch {
      setError(Locale.label("mobile.screens.unableToSaveChanges"));
    }
  };

  return (
    <Sheet open onClose={onClose} title={registration.event?.title || Locale.label("registration.questions")}>
      <>
        {error && <Box sx={{ mb: 2 }}><Notice tone="error">{error}</Notice></Box>}
        {available === null && <Skeleton variant="rectangular" height={120} />}
        {available === false && <QuietEmpty>{Locale.label("registration.mine.questionsUnavailable")}</QuietEmpty>}
        {available && (
          <FormSubmissionEdit
            churchId={churchId}
            addFormId=""
            unRestrictedFormId={formId}
            contentType="event"
            contentId={registration.eventId || ""}
            formSubmissionId=""
            personId={personId}
            updatedFunction={(fs?: FormSubmissionInterface) => { void handleSaved(fs); }}
            cancelFunction={onClose}
            showHeader={false}
            noBackground={true}
          />
        )}
      </>
    </Sheet>
  );
};
