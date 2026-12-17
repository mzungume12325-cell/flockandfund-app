// Flock & Fund: the logic of the member give form (mobile/components/GiveForm.tsx), kept free of React so it can be
// unit tested. The server calls and their bodies copy what the shared giving form sends for a Stripe church: the fee
// comes from /donate/fee, a gift goes to /donate/charge, a repeating gift to /donate/subscribe, a new card is saved
// through /paymentmethods/addcard first. Fees are never worked out here: the server's number is only added on.

export type GiveFrequency = "once" | "week" | "month";

export interface GiveMethod {
  id: string;
  type: "card" | "bank";
  customerId?: string;
}

export interface GiveChargeInput {
  method: GiveMethod;
  customerId?: string | null;
  gatewayId?: string;
  person: { id: string; email: string; name: string };
  /** The gift itself, before any fee. */
  amount: number;
  /** The server's fee for this gift, or 0 when the giver is not covering it. */
  coveredFee: number;
  fundId: string;
  frequency: GiveFrequency;
  startsAt: number;
  currency: string;
  church: { name: string; subDomain: string; churchURL: string; logo: string };
}

export const QUICK_AMOUNTS = [25, 50, 100, 250];
export const MIN_GIFT = 0.5;
export const MAX_GIFT = 999999.99;

const cents = (n: number) => Math.round(n * 100);

/** Adds money in whole cents so 100 + 3.3 is 103.3 and never 103.30000000000001. */
export const addMoney = (a: number, b: number): number => (cents(a) + cents(b)) / 100;

/** What may stay in the amount box while typing: digits, one point, two decimals. */
export const cleanAmountInput = (text: string): string => {
  const kept = (text || "").replace(/[^\d.]/g, "");
  const dot = kept.indexOf(".");
  if (dot === -1) return kept.slice(0, 6);
  const whole = kept.slice(0, dot).slice(0, 6);
  const decimals = kept.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  return `${whole}.${decimals}`;
};

/** The typed amount as a number of dollars (or the church's currency), 0 when it is not a usable amount. */
export const parseAmount = (text: string): number => {
  const cleaned = cleanAmountInput(text);
  if (!cleaned || cleaned === ".") return 0;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(cents(value) / 100, MAX_GIFT);
};

/** How a finished amount reads in the box: always two decimals. */
export const tidyAmount = (text: string): string => {
  const value = parseAmount(text);
  return value > 0 ? value.toFixed(2) : "";
};

export const canGive = (amount: number): boolean => amount >= MIN_GIFT && amount <= MAX_GIFT;

export const giftTotal = (amount: number, fee: number, cover: boolean): number => (cover && fee > 0 ? addMoney(amount, fee) : amount);

export const intervalFor = (frequency: GiveFrequency): { interval_count: number; interval: string } => ({
  interval_count: 1,
  interval: frequency === "week" ? "week" : "month"
});

export const feeRequest = (churchId: string, amount: number, gatewayId: string | undefined, currency: string | undefined, methodType: "card" | "bank") => {
  const body: { amount: number; provider: string; gatewayId?: string; currency: string; type?: string } = { amount, provider: "stripe", gatewayId, currency: currency || "USD" };
  if (methodType === "bank") body.type = "ach";
  return { endpoint: "/donate/fee?churchId=" + (churchId || ""), body };
};

// The fund a gift starts on: the church's general fund when it has one, not simply the first in the list
// (alphabetical order put "Benevolence Fund" first at the demo church).
const GENERAL_FUND = [/\bgeneral\b/i, /\btithes?\b/i, /\boffering/i, /\boperating\b/i];
export const defaultFundId = (funds: { id?: string; name?: string }[]): string => {
  for (const rule of GENERAL_FUND) {
    const hit = funds.find((f) => f.id && rule.test(f.name || ""));
    if (hit) return hit.id!;
  }
  return funds[0]?.id || "";
};

// A one-time gift with "Save this card" unticked: the card is added (the charge needs it on the account), then removed.
export const forgetCardRequest = (paymentMethodId: string, customerId: string) => ({
  endpoint: "/paymentmethods/" + encodeURIComponent(paymentMethodId) + "/" + encodeURIComponent(customerId) + "?provider=stripe"
});

export const addCardRequest = (stripePaymentMethodId: string, person: { id: string; email: string; name: string }, churchId: string, gatewayId: string | undefined) => ({
  endpoint: "/paymentmethods/addcard",
  body: { id: stripePaymentMethodId, personId: person.id, email: person.email, name: person.name, churchId, provider: "stripe", gatewayId }
});

export const chargeRequest = (input: GiveChargeInput) => ({
  endpoint: input.frequency === "once" ? "/donate/charge" : "/donate/subscribe",
  body: {
    id: input.method.id,
    type: input.method.type,
    provider: "stripe",
    customerId: input.method.customerId || input.customerId || undefined,
    gatewayId: input.gatewayId,
    person: input.person,
    amount: giftTotal(input.amount, input.coveredFee, input.coveredFee > 0),
    funds: [{ id: input.fundId, amount: input.amount }],
    billing_cycle_anchor: input.startsAt,
    interval: intervalFor(input.frequency),
    notes: "",
    currency: input.currency,
    church: input.church
  }
});

const OK_STATUSES = ["succeeded", "pending", "active", "processing"];
export const isPaid = (result: { status?: string } | null | undefined): boolean => !!result?.status && OK_STATUSES.includes(result.status);

/** Stripe asks for the bank's own check (3-D Secure) by answering requires_action with a client secret. */
export const needsBankCheck = (result: { status?: string; client_secret?: string } | null | undefined): boolean =>
  result?.status === "requires_action" && !!result?.client_secret;

/** The reason inside a server or Stripe error, as a sentence the giver can read. Empty when there is none worth showing. */
export const readError = (raw: unknown): string => {
  if (raw == null) return "";
  const r = raw as { message?: unknown; error?: unknown; raw?: { message?: unknown } };
  let text: unknown = typeof raw === "string" ? raw : (r.error ?? r.raw?.message ?? r.message ?? "");
  if (text && typeof text === "object") text = (text as { message?: unknown }).message ?? "";
  if (typeof text !== "string") return "";
  const json = text.match(/\{[\s\S]*\}/);
  if (json) {
    try {
      const parsed = JSON.parse(json[0]);
      const inner = parsed?.error ?? parsed?.message;
      text = typeof inner === "string" ? inner : (inner?.message || "");
    } catch { /* not JSON: keep the text */ }
  }
  const reason = String(text || "").trim();
  // Stack traces, HTML error pages and bare status codes help nobody.
  if (!reason || reason.length > 180 || /<[a-z!]|^\d{3}$|\bat .+:\d+/i.test(reason)) return "";
  return reason;
};

/** Stripe words card and form problems for the giver ("Your card number is incomplete."); its other errors are for developers. */
export const stripeReason = (error: { type?: string; message?: string } | null | undefined): string =>
  (error && (error.type === "card_error" || error.type === "validation_error") && error.message) || "";

/** True when the request never got an answer, so nobody can say whether the gift was taken. */
export const lostConnection = (raw: unknown): boolean => {
  const message = raw instanceof Error ? raw.message : typeof raw === "string" ? raw : "";
  return /failed to fetch|networkerror|load failed|network request failed/i.test(message);
};

export const methodLabel = (pm: { name?: string | null; last4?: string | null; type?: string }): string => {
  const name = (pm.name || "").trim();
  const nice = name ? name.charAt(0).toUpperCase() + name.slice(1) : "";
  return [nice, pm.last4 ? `····${pm.last4}` : ""].filter(Boolean).join(" ");
};
