"use client";

// Flock & Fund: the signed-in give form, built from Figma "Give (card, covering fees)" 5:2 and "Cover the fees" 4:15.
// It talks to the server exactly as the shared giving form does for a Stripe church (see helpers/giveForm.ts); only
// the screen is ours. Churches on Connect giving send their Stripe account with the gateway, and Stripe must be
// loaded with it or the card is made on the wrong account (see tools/connect-giving-form.cjs).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Checkbox, CircularProgress, FormControlLabel, Switch, Typography } from "@mui/material";
import { loadStripe } from "@stripe/stripe-js";
import { CardElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { ApiHelper, CurrencyHelper, Locale } from "@churchapps/apphelper";
import type { PaymentGateway, SavedPaymentMethod } from "@churchapps/apphelper/donations";
import type { ChurchInterface, FundInterface, PersonInterface } from "@churchapps/helpers";
import { mobileTheme } from "./mobileTheme";
import { Eyebrow, QuietEmpty, Sheet, TextLink } from "./kit";
import {
  QUICK_AMOUNTS, MIN_GIFT, addCardRequest, defaultFundId, forgetCardRequest, canGive, chargeRequest, cleanAmountInput, feeRequest, giftTotal, isPaid, lostConnection,
  methodLabel, needsBankCheck, parseAmount, readError, stripeReason, tidyAmount
} from "../helpers/giveForm";
import type { GiveFrequency, GiveMethod } from "../helpers/giveForm";

interface Props {
  church: ChurchInterface;
  churchLogo?: string;
  person: PersonInterface | null;
  customerId: string | null;
  paymentMethods: SavedPaymentMethod[];
  gateway: PaymentGateway;
  /** A gift went through: refresh the page's giving data. */
  onGiven: () => void;
  /** Leave the form for the giving page. */
  onDone: () => void;
}

const tc = mobileTheme.colors;
const NEW_CARD = "__new__";
const pad = { mx: { xs: "16px", md: 0 } };
const choiceSx = (on: boolean) => ({
  boxSizing: "border-box" as const,
  border: on ? `2px solid ${tc.primary}` : `1px solid ${tc.border}`,
  bgcolor: on ? tc.chip : tc.surface,
  borderRadius: "10px",
  fontFamily: "inherit",
  cursor: "pointer",
  transition: "background-color 160ms ease, border-color 160ms ease",
  "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: "2px" },
  "&:disabled": { cursor: "default" }
});

// Figma toggle 3:22: 52 by 32, brand track when on.
const switchSx = {
  width: 52,
  height: 32,
  p: 0,
  flex: "none",
  "& .MuiSwitch-switchBase": { p: 0, m: "3px", "&.Mui-checked": { transform: "translateX(20px)", color: "#FFFFFF" }, "&.Mui-checked + .MuiSwitch-track": { bgcolor: tc.primary, opacity: 1 }, "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.6 } },
  "& .MuiSwitch-thumb": { width: 26, height: 26, bgcolor: "#FFFFFF", boxShadow: "0 1px 3px #00000033" },
  "& .MuiSwitch-track": { borderRadius: "16px", bgcolor: tc.control, opacity: 1 },
  "& .Mui-focusVisible + .MuiSwitch-track": { outline: `2px solid ${tc.primary}`, outlineOffset: "2px" }
};

const Section = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
    <Eyebrow>{label}</Eyebrow>
    {children}
  </Box>
);

const RadioDot = ({ on }: { on: boolean }) => (
  <Box aria-hidden sx={{ flex: "none", width: 20, height: 20, borderRadius: "50%", boxSizing: "border-box", border: on ? `6px solid ${tc.primary}` : `2px solid ${tc.control}`, bgcolor: tc.surface }} />
);

const ChoiceCard = ({ on, title, detail, onSelect, disabled, testId }: { on: boolean; title: string; detail?: React.ReactNode; onSelect: () => void; disabled?: boolean; testId: string }) => (
  <Box
    component="button"
    type="button"
    role="radio"
    aria-checked={on}
    disabled={disabled}
    onClick={onSelect}
    data-testid={testId}
    sx={{ ...choiceSx(on), width: "100%", minHeight: 56, display: "flex", alignItems: "center", gap: "12px", textAlign: "left", px: on ? "15px" : "16px", py: on ? "11px" : "12px" }}
  >
    <RadioDot on={on} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{title}</Typography>
      {detail && <Typography component="span" sx={{ display: "block", mt: "4px", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{detail}</Typography>}
    </Box>
  </Box>
);

const GiveFormInner = ({ church, churchLogo, person, customerId, paymentMethods, gateway, onGiven, onDone }: Props) => {
  const stripe = useStripe();
  const elements = useElements();
  const currency = gateway.currency || "usd";
  const money = (n: number) => CurrencyHelper.formatCurrencyWithLocale(n, currency);
  const symbol = CurrencyHelper.getCurrencySymbol(currency) || "$";
  const methods = useMemo(() => paymentMethods.filter((pm) => (pm.provider || "").toLowerCase() === "stripe" && (pm.type === "card" || pm.type === "bank")), [paymentMethods]);

  const [amountText, setAmountText] = useState("");
  const [funds, setFunds] = useState<FundInterface[] | null>(null);
  const [fundId, setFundId] = useState("");
  const [fundSheet, setFundSheet] = useState(false);
  const [frequency, setFrequency] = useState<GiveFrequency>("once");
  const [keepCard, setKeepCard] = useState(true);
  const [methodId, setMethodId] = useState<string>(methods[0]?.id || NEW_CARD);
  const [cover, setCover] = useState(gateway.payFees === true);
  const [quote, setQuote] = useState<{ amount: number; type: "card" | "bank"; fee: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ total: number; fund: string; frequency: GiveFrequency } | null>(null);
  const busyRef = useRef(false);
  const pickedMethod = useRef(false);
  // A new card is saved to the giver's account before it is charged. If the charge then fails, the next try uses
  // that saved card instead of saving the same card a second time.
  const newCardSaved = useRef<GiveMethod | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const amount = parseAmount(amountText);
  const method = methods.find((pm) => pm.id === methodId);
  const methodType: "card" | "bank" = method?.type === "bank" ? "bank" : "card";
  const fund = funds?.find((f) => f.id === fundId);

  // Donor-facing list: only the funds the church shows to givers.
  useEffect(() => {
    let alive = true;
    ApiHelper.get(church?.id ? `/funds/churchId/${church.id}` : "/funds", "GivingApi")
      .then((data: FundInterface[]) => {
        if (!alive) return;
        const list = Array.isArray(data) ? data : [];
        setFunds(list);
        setFundId((current) => current || defaultFundId(list));
      })
      .catch(() => { if (alive) setFunds([]); });
    return () => { alive = false; };
  }, [church?.id]);

  // The page can open on a remembered list of cards and then get the fresh one: keep the choice valid, and keep the
  // giver's own choice once they have made one.
  useEffect(() => {
    if (done) return;
    const stillThere = methodId === NEW_CARD ? true : methods.some((pm) => pm.id === methodId);
    if (!stillThere || (!pickedMethod.current && methodId === NEW_CARD && methods.length > 0)) setMethodId(methods[0]?.id || NEW_CARD);
  }, [methods, methodId, done]);

  // The fee always comes from the server, for this amount and this way of paying.
  useEffect(() => {
    if (!canGive(amount)) return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      let fee = 0;
      try {
        const { endpoint, body } = feeRequest(church?.id || "", amount, gateway.id, gateway.currency, methodType);
        const answer = await ApiHelper.post(endpoint, body, "GivingApi");
        fee = Number(answer?.calculatedFee) || 0;
      } catch { fee = 0; }
      if (alive) setQuote({ amount, type: methodType, fee });
    }, 350);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [amount, methodType, church?.id, gateway.id, gateway.currency]);

  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [error]);

  const ready = canGive(amount);
  const quoted = ready && !!quote && quote.amount === amount && quote.type === methodType;
  const fee = quoted ? quote!.fee : 0;
  const total = giftTotal(amount, fee, cover);
  const showCover = ready && (quoted ? fee > 0 : (quote?.fee || 0) > 0);
  const figure = (n: number) => (quoted ? money(n) : "…");
  const canSubmit = ready && quoted && !!fund && !busy && (methodId !== NEW_CARD || !!stripe);

  const pickAmount = (text: string) => { setError(null); setAmountText(text); };

  const give = async () => {
    if (busyRef.current || !canSubmit || !fund) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    const problem = (reason?: string) => setError(reason ? Locale.label("mobile.giving.giftProblem").replace("{}", reason) : Locale.label("mobile.giving.giftProblemPlain"));
    try {
      const giver = { id: person?.id || "", email: person?.contactInfo?.email || "", name: person?.name?.display || "" };
      let payWith: GiveMethod;
      if (method) payWith = { id: method.id, type: methodType };
      else if (newCardSaved.current) payWith = newCardSaved.current;
      else {
        const card = elements?.getElement(CardElement);
        if (!stripe || !card) { setError(Locale.label("mobile.giving.cardNotReady")); return; }
        const made = await stripe.createPaymentMethod({ type: "card", card });
        if (made.error || !made.paymentMethod) { problem(stripeReason(made.error)); return; }
        const add = addCardRequest(made.paymentMethod.id, giver, church?.id || "", gateway.id);
        let saved: { paymentMethod?: { id?: string }; customerId?: string; error?: unknown; raw?: { message?: string } };
        try { saved = await ApiHelper.post(add.endpoint, add.body, "GivingApi"); } catch (e) { problem(readError(e)); return; }
        if (saved?.error || saved?.raw?.message || !saved?.paymentMethod?.id) { problem(readError(saved)); return; }
        payWith = { id: saved.paymentMethod.id, type: "card", customerId: saved.customerId };
        newCardSaved.current = payWith;
      }

      const { endpoint, body } = chargeRequest({
        method: payWith,
        customerId,
        gatewayId: gateway.id,
        person: giver,
        amount,
        coveredFee: cover ? fee : 0,
        fundId: fund.id!,
        frequency,
        startsAt: Date.now(),
        currency: gateway.currency || "usd",
        church: { name: church?.name || "", subDomain: church?.subDomain || "", churchURL: window.location.origin, logo: churchLogo || "" }
      });
      let result: { status?: string; client_secret?: string } | null;
      try { result = await ApiHelper.post(endpoint, body, "GivingApi"); } catch (e) {
        if (lostConnection(e)) setError(Locale.label("mobile.giving.giftUnsure")); else problem(readError(e));
        return;
      }
      // No answer is not a "no": never invite a second try that could charge twice.
      if (!result) { setError(Locale.label("mobile.giving.giftUnsure")); return; }
      if (needsBankCheck(result)) {
        if (!stripe) { setError(Locale.label("mobile.giving.cardNotReady")); return; }
        const check = await stripe.confirmCardPayment(result.client_secret!);
        if (check.error) { problem(stripeReason(check.error)); return; }
        if (check.paymentIntent?.status !== "succeeded") { setError(Locale.label("mobile.giving.giftNotFinished")); return; }
      } else if (!isPaid(result)) { problem(readError(result)); return; }

      // Unticked "Save this card": take the new card off the account again. The gift has gone through, so a
      // failure here is only logged; the member can still remove the card under My giving.
      const added = newCardSaved.current;
      if (added && frequency === "once" && !keepCard) {
        const custId = added.customerId || customerId;
        if (custId) ApiHelper.delete(forgetCardRequest(added.id, custId).endpoint, "GivingApi").catch((e) => console.warn("Could not remove the card after the gift", e));
      }
      newCardSaved.current = null;
      setDone({ total: body.amount, fund: fund.name || "", frequency });
      onGiven();
      window.scrollTo({ top: 0 });
    } catch (e) {
      problem(readError(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Box data-testid="give-thanks" sx={{ ...pad, p: "24px 20px", borderRadius: "16px", bgcolor: tc.surface, border: `1px solid ${tc.border}`, textAlign: "center" }}>
        <Typography component="h2" sx={{ fontFamily: mobileTheme.fonts.serif, fontSize: 28, lineHeight: "36px", fontWeight: 600, letterSpacing: "-0.25px", color: tc.text }}>{Locale.label("mobile.giving.thankYou")}</Typography>
        <Typography sx={{ mt: "8px", fontSize: 17, lineHeight: "24px", fontWeight: 600, color: tc.text, fontVariantNumeric: "tabular-nums" }}>
          {Locale.label("mobile.giving.giftTo").replace("{amount}", money(done.total)).replace("{fund}", done.fund)}
        </Typography>
        {done.frequency !== "once" && (
          <Typography sx={{ mt: "4px", fontSize: 14, lineHeight: "20px", color: tc.textSecondary }}>
            {done.frequency === "week" ? Locale.label("mobile.giving.repeatsWeekly") : Locale.label("mobile.giving.repeatsMonthly")}
          </Typography>
        )}
        <Typography sx={{ mt: "4px", fontSize: 14, lineHeight: "20px", color: tc.textSecondary }}>{Locale.label("mobile.giving.receiptByEmail")}</Typography>
        <Button variant="contained" fullWidth data-testid="give-done" onClick={onDone} sx={{ mt: "20px", minHeight: 52, fontSize: 16, fontWeight: 600 }}>{Locale.label("mobile.giving.backToGiving")}</Button>
      </Box>
    );
  }

  if (!funds) return <QuietEmpty sx={pad}>{Locale.label("mobile.screens.loadingForm")}</QuietEmpty>;
  if (!funds.length) return <QuietEmpty sx={pad}>{Locale.label("mobile.giving.noFunds")}</QuietEmpty>;

  const frequencies: { value: GiveFrequency; label: string }[] = [
    { value: "once", label: Locale.label("mobile.giving.oneTime") },
    { value: "week", label: Locale.label("mobile.giving.weekly") },
    { value: "month", label: Locale.label("mobile.giving.monthly") }
  ];
  const feeLine = quoted && fee > 0 ? Locale.label("mobile.giving.feesOnGift").replace("{}", money(fee)) : undefined;
  // The button names the exact total, so there is no separate confirm step; until the server has priced this amount it names none.
  const buttonLabel = !(ready && quoted)
    ? Locale.label("mobile.giving.give")
    : (frequency === "week" ? Locale.label("mobile.giving.giveAmountWeekly") : frequency === "month" ? Locale.label("mobile.giving.giveAmountMonthly") : Locale.label("mobile.giving.giveAmount")).replace("{}", money(total));

  return (
    <Box
      component="form"
      noValidate
      aria-busy={busy}
      onSubmit={(e: React.FormEvent) => e.preventDefault()}
      sx={{ ...pad, display: "flex", flexDirection: "column", gap: "24px", minWidth: 0 }}
    >
      <Section label={Locale.label("mobile.giving.yourGift")}>
        <Box component="label" sx={{ display: "flex", alignItems: "baseline", minWidth: 0, color: amount > 0 ? tc.text : tc.textHint, fontSize: amountText.length > 8 ? 40 : 56, lineHeight: "64px", fontWeight: 700, letterSpacing: "-1.5px", fontVariantNumeric: "tabular-nums", cursor: "text" }}>
          <span aria-hidden>{symbol}</span>
          <Box
            component="input"
            data-testid="give-amount"
            aria-label={Locale.label("mobile.giving.amount")}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            disabled={busy}
            value={amountText}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => pickAmount(cleanAmountInput(e.target.value))}
            onBlur={() => setAmountText((t) => tidyAmount(t))}
            // Enter (or the phone keyboard's Go) only finishes the amount. A gift is sent by the button alone.
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
            sx={{ flex: 1, minWidth: 0, width: "100%", p: 0, m: 0, border: 0, outline: 0, background: "none", font: "inherit", letterSpacing: "inherit", color: tc.text, "&::placeholder": { color: tc.textHint, opacity: 1 }, "&:disabled": { color: tc.text, WebkitTextFillColor: tc.text, opacity: 1 } }}
          />
        </Box>
        <Box role="group" aria-label={Locale.label("mobile.giving.quickAmounts")} sx={{ display: "flex", gap: "8px" }}>
          {QUICK_AMOUNTS.map((q) => {
            const on = amount === q;
            return (
              <Box
                key={q}
                component="button"
                type="button"
                aria-pressed={on}
                disabled={busy}
                data-testid={`give-quick-${q}`}
                onClick={() => pickAmount(q.toFixed(2))}
                sx={{ ...choiceSx(on), flex: "1 1 0", minWidth: 0, height: 52, p: 0, fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: on ? tc.onChip : tc.text }}
              >
                {symbol}{q}
              </Box>
            );
          })}
        </Box>
      </Section>

      <Section label={Locale.label("mobile.giving.fund")}>
        <Box data-testid="give-fund" sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 48, px: "16px", py: "12px", boxSizing: "border-box", borderRadius: "10px", border: `1px solid ${tc.border}`, bgcolor: tc.surface }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>{fund?.name}</Typography>
          {funds.length > 1 && <TextLink data-testid="give-fund-change" disabled={busy} onClick={() => setFundSheet(true)}>{Locale.label("mobile.giving.change")}</TextLink>}
        </Box>
        {fund?.description?.trim() && <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary, whiteSpace: "pre-line" }}>{fund.description.trim()}</Typography>}
      </Section>

      <Section label={Locale.label("mobile.giving.howOften")}>
        <Box role="radiogroup" aria-label={Locale.label("mobile.giving.howOften")} sx={{ display: "flex", gap: "4px", p: "4px", borderRadius: "10px", bgcolor: tc.surfaceVariant }}>
          {frequencies.map((f) => {
            const on = f.value === frequency;
            return (
              <Box
                key={f.value}
                component="button"
                type="button"
                role="radio"
                aria-checked={on}
                disabled={busy}
                data-testid={`give-frequency-${f.value}`}
                onClick={() => setFrequency(f.value)}
                sx={{ flex: "1 1 0", minWidth: 0, minHeight: 44, px: "4px", border: 0, borderRadius: "10px", fontFamily: "inherit", fontSize: 15, lineHeight: "22px", fontWeight: on ? 600 : 400, cursor: "pointer", bgcolor: on ? tc.surface : "transparent", color: on ? tc.text : tc.textSecondary, boxShadow: on ? "0px 1px 3px 0px #00000014" : "none", transition: "background-color 160ms ease", "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: "2px" } }}
              >
                {f.label}
              </Box>
            );
          })}
        </Box>
      </Section>

      <Section label={Locale.label("mobile.giving.payWith")}>
        <Box role="radiogroup" aria-label={Locale.label("mobile.giving.payWith")} sx={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {methods.map((pm) => (
            <ChoiceCard
              key={pm.id}
              testId={`give-method-${pm.id}`}
              on={pm.id === methodId}
              disabled={busy}
              title={methodLabel(pm) || (pm.type === "bank" ? Locale.label("mobile.giving.bankAccount") : Locale.label("mobile.giving.card"))}
              detail={pm.id === methodId ? feeLine : undefined}
              onSelect={() => { pickedMethod.current = true; setError(null); setMethodId(pm.id); }}
            />
          ))}
          <ChoiceCard
            testId="give-method-new"
            on={methodId === NEW_CARD}
            disabled={busy}
            title={Locale.label("mobile.giving.newCard")}
            detail={methodId === NEW_CARD ? feeLine : undefined}
            onSelect={() => { pickedMethod.current = true; setError(null); setMethodId(NEW_CARD); }}
          />
        </Box>
        {methodId === NEW_CARD && (
          <Box>
            {/* Stripe also reports a change when the box is only switched off and on while sending, so a message is never
                cleared from here; a card that stops being complete has been edited and counts as a different card. */}
            <Box data-testid="give-card-field" sx={{ px: "16px", py: "15px", borderRadius: "10px", border: `1px solid ${tc.border}`, bgcolor: "#FFFFFF" }}>
              <CardElement options={{ style: { base: { fontSize: "16px", color: "#1A1917", "::placeholder": { color: "#857F74" } } }, disabled: busy, disableLink: true }} onChange={(e) => { if (!e.complete) newCardSaved.current = null; }} />
            </Box>
            {frequency === "once" ? (
              <FormControlLabel
                data-testid="give-keep-card"
                sx={{ mt: "4px", ml: "-6px", "& .MuiFormControlLabel-label": { fontSize: 14, color: tc.textSecondary } }}
                control={<Checkbox size="small" checked={keepCard} disabled={busy} onChange={(e) => setKeepCard(e.target.checked)} />}
                label={Locale.label("mobile.giving.saveCard")}
              />
            ) : (
              <Typography sx={{ mt: "8px", fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>{Locale.label("mobile.giving.cardKeptForRepeat")}</Typography>
            )}
          </Box>
        )}
      </Section>

      {showCover && (
        <Box data-testid="give-cover-card" sx={{ display: "flex", flexDirection: "column", gap: "12px", p: "16px", borderRadius: "16px", bgcolor: tc.goldBg }}>
          <Box component="label" sx={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography component="span" data-testid="give-cover-title" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.giving.coverFees").replace("{}", figure(fee))}</Typography>
              <Typography component="span" sx={{ display: "block", mt: "4px", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>
                {Locale.label("mobile.giving.coverFeesFor").replace("{church}", church?.name || Locale.label("mobile.screens.ourChurch")).replace("{amount}", money(amount))}
              </Typography>
            </Box>
            <Switch sx={switchSx} disableRipple checked={cover} disabled={busy} onChange={(_e, on) => setCover(on)} slotProps={{ input: { "data-testid": "give-cover" } as React.InputHTMLAttributes<HTMLInputElement> }} />
          </Box>
          {cover && (
            <Box sx={{ borderTop: `1px solid ${tc.border}`, pt: "12px", display: "flex", flexDirection: "column", gap: "4px", fontVariantNumeric: "tabular-nums" }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>
                <span>{Locale.label("mobile.giving.fees")}</span>
                <span data-testid="give-fee">{figure(fee)}</span>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text }}>
                <span>{Locale.label("mobile.giving.totalYouGive")}</span>
                <span data-testid="give-total">{figure(total)}</span>
              </Box>
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {error && (
          <Box ref={errorRef} role="alert" data-testid="give-error" sx={{ p: "12px 16px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{error}</Box>
        )}
        {amountText !== "" && amount > 0 && !ready && (
          <Typography data-testid="give-too-low" sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>{Locale.label("mobile.giving.tooLow").replace("{}", money(MIN_GIFT))}</Typography>
        )}
        <Button type="button" variant="contained" fullWidth disabled={!canSubmit} onClick={give} data-testid="give-submit" sx={{ minHeight: 56, fontSize: 16, lineHeight: "24px", fontWeight: 600, fontVariantNumeric: "tabular-nums", "&.Mui-disabled": { bgcolor: tc.surfaceVariant, color: tc.textSecondary } }}>
          {busy ? <><CircularProgress size={18} color="inherit" sx={{ mr: "10px" }} />{Locale.label("mobile.giving.sending")}</> : buttonLabel}
        </Button>
        <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, textAlign: "center" }}>{Locale.label("mobile.giving.receiptNote")}</Typography>
      </Box>

      <Sheet open={fundSheet} onClose={() => setFundSheet(false)} title={Locale.label("mobile.giving.chooseFund")}>
        <Box role="radiogroup" aria-label={Locale.label("mobile.giving.chooseFund")} sx={{ display: "flex", flexDirection: "column", gap: "8px", pb: "8px" }}>
          {funds.map((f) => (
            <ChoiceCard key={f.id} testId={`give-fund-${f.id}`} on={f.id === fundId} title={f.name || ""} detail={f.description?.trim() || undefined} onSelect={() => { setFundId(f.id!); setFundSheet(false); }} />
          ))}
        </Box>
      </Sheet>
    </Box>
  );
};

export const GiveForm = (props: Props) => {
  // The page's own gateway list is the staff view for people who run the church's settings, and that view does not
  // carry the Stripe account in the place the form reads. The public gateway answer always does, so the account (and
  // whether the church asks givers to cover fees) is read from there before Stripe is loaded.
  const [published, setPublished] = useState<PaymentGateway | null | undefined>(undefined);
  const churchId = props.church?.id || "";
  useEffect(() => {
    let alive = true;
    ApiHelper.get(`/donate/gateways/${churchId}`, "GivingApi")
      .then((answer: { gateways?: PaymentGateway[] }) => {
        const list = Array.isArray(answer?.gateways) ? answer.gateways : [];
        if (alive) setPublished(list.find((g) => g.id === props.gateway.id) || list.find((g) => (g.provider || "").toLowerCase() === "stripe" && g.enabled !== false) || null);
      })
      .catch(() => { if (alive) setPublished(null); });
    return () => { alive = false; };
  }, [churchId, props.gateway.id]);

  const account: string | undefined = published?.settings?.stripeAccount || props.gateway.settings?.stripeAccount || props.gateway.settings?.connectAccountId || undefined;
  const publicKey = published?.publicKey || props.gateway.publicKey;
  const gateway = useMemo<PaymentGateway>(
    () => ({ ...props.gateway, publicKey, payFees: published ? published.payFees : props.gateway.payFees }),
    [props.gateway, publicKey, published]
  );
  const stripePromise = useMemo(
    () => (published !== undefined && publicKey ? loadStripe(publicKey, account ? { stripeAccount: account } : undefined) : null),
    [published, publicKey, account]
  );
  if (published === undefined) return <QuietEmpty sx={pad}>{Locale.label("mobile.screens.loadingForm")}</QuietEmpty>;
  // Stripe's wrapper ignores a changed key or account, so start it again when either changes: a card must never be
  // made on the wrong account.
  return (
    <Elements key={`${publicKey || ""}|${account || ""}`} stripe={stripePromise}>
      <GiveFormInner {...props} gateway={gateway} />
    </Elements>
  );
};
