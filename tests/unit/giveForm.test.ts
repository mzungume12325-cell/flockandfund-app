import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addCardRequest, addMoney, canGive, defaultFundId, forgetCardRequest, chargeRequest, cleanAmountInput, feeRequest, giftTotal, intervalFor, isPaid, lostConnection,
  methodLabel, needsBankCheck, parseAmount, readError, stripeReason, tidyAmount
} from "../../src/app/[sdSlug]/mobile/helpers/giveForm.ts";

const person = { id: "PER00000082", email: "demo@b1.church", name: "Demo User" };
const church = { name: "Grace Community Church", subDomain: "grace", churchURL: "http://grace.localhost:3301", logo: "" };
const base = { customerId: "cus_saved", gatewayId: "GAT00000001", person, amount: 100, fundId: "FUN00000006", startsAt: 1797259502350, currency: "USD", church };

describe("give form amounts", () => {
  it("keeps only digits, one point and two decimals while typing", () => {
    assert.equal(cleanAmountInput("$1,234.567"), "1234.56");
    assert.equal(cleanAmountInput("12.3.4"), "12.34");
    assert.equal(cleanAmountInput("abc"), "");
    assert.equal(cleanAmountInput(".5"), ".5");
    assert.equal(cleanAmountInput("12345678"), "123456");
  });

  it("reads a typed amount as money", () => {
    assert.equal(parseAmount("100"), 100);
    assert.equal(parseAmount("$1,250.50"), 1250.5);
    assert.equal(parseAmount("19.99"), 19.99);
    assert.equal(parseAmount(""), 0);
    assert.equal(parseAmount("."), 0);
    assert.equal(parseAmount("0"), 0);
    assert.equal(parseAmount("-5"), 5);
  });

  it("shows a finished amount with two decimals", () => {
    assert.equal(tidyAmount("100"), "100.00");
    assert.equal(tidyAmount("7.5"), "7.50");
    assert.equal(tidyAmount(""), "");
  });

  it("allows 50 cents and up", () => {
    assert.equal(canGive(0.49), false);
    assert.equal(canGive(0.5), true);
    assert.equal(canGive(0), false);
  });

  it("adds the fee in whole cents", () => {
    assert.equal(addMoney(100, 3.3), 103.3);
    assert.equal(addMoney(0.1, 0.2), 0.3);
    assert.equal(addMoney(19.99, 0.89), 20.88);
    assert.equal(giftTotal(100, 3.3, true), 103.3);
    assert.equal(giftTotal(100, 3.3, false), 100);
    assert.equal(giftTotal(100, 0, true), 100);
  });
});

// The bodies below are what the shared giving form sent for the same choices, recorded in Chrome on 2026-12-14
// before this form replaced it (demo church, $100 to one fund, the server's fee of $3.30).
describe("give form server calls match the shared form", () => {
  it("asks the server for the fee", () => {
    assert.deepEqual(feeRequest("CHU00000001", 100, "GAT00000001", "USD", "card"), {
      endpoint: "/donate/fee?churchId=CHU00000001",
      body: { amount: 100, provider: "stripe", gatewayId: "GAT00000001", currency: "USD" }
    });
    assert.equal(feeRequest("CHU00000001", 100, "GAT00000001", "USD", "bank").body.type, "ach");
  });

  it("one-time gift with a saved card, covering the fee", () => {
    assert.deepEqual(chargeRequest({ ...base, method: { id: "pm_saved", type: "card" }, coveredFee: 3.3, frequency: "once" }), {
      endpoint: "/donate/charge",
      body: {
        id: "pm_saved",
        type: "card",
        provider: "stripe",
        customerId: "cus_saved",
        gatewayId: "GAT00000001",
        person,
        amount: 103.3,
        funds: [{ id: "FUN00000006", amount: 100 }],
        billing_cycle_anchor: 1797259502350,
        interval: { interval_count: 1, interval: "month" },
        notes: "",
        currency: "USD",
        church
      }
    });
  });

  it("one-time gift without covering the fee sends the plain amount", () => {
    const { body } = chargeRequest({ ...base, method: { id: "pm_saved", type: "card" }, coveredFee: 0, frequency: "once" });
    assert.equal(body.amount, 100);
    assert.deepEqual(body.funds, [{ id: "FUN00000006", amount: 100 }]);
  });

  it("a new card is saved first, then charged with the customer the server gave back", () => {
    assert.deepEqual(addCardRequest("pm_from_stripe", person, "CHU00000001", "GAT00000001"), {
      endpoint: "/paymentmethods/addcard",
      body: { id: "pm_from_stripe", personId: "PER00000082", email: "demo@b1.church", name: "Demo User", churchId: "CHU00000001", provider: "stripe", gatewayId: "GAT00000001" }
    });
    const { endpoint, body } = chargeRequest({ ...base, customerId: null, method: { id: "pm_new", type: "card", customerId: "cus_new" }, coveredFee: 3.3, frequency: "once" });
    assert.equal(endpoint, "/donate/charge");
    assert.equal(body.id, "pm_new");
    assert.equal(body.customerId, "cus_new");
    assert.equal(body.amount, 103.3);
  });

  it("monthly and weekly gifts go to the subscribe route", () => {
    const monthly = chargeRequest({ ...base, method: { id: "pm_saved", type: "card" }, coveredFee: 3.3, frequency: "month" });
    assert.equal(monthly.endpoint, "/donate/subscribe");
    assert.deepEqual(monthly.body.interval, { interval_count: 1, interval: "month" });
    assert.equal(monthly.body.amount, 103.3);
    const weekly = chargeRequest({ ...base, method: { id: "pm_saved", type: "card" }, coveredFee: 0, frequency: "week" });
    assert.equal(weekly.endpoint, "/donate/subscribe");
    assert.deepEqual(weekly.body.interval, { interval_count: 1, interval: "week" });
    assert.deepEqual(intervalFor("once"), { interval_count: 1, interval: "month" });
  });

  it("a saved bank account is sent as a bank", () => {
    assert.equal(chargeRequest({ ...base, method: { id: "ba_1", type: "bank" }, coveredFee: 0, frequency: "once" }).body.type, "bank");
  });
});

describe("give form answers", () => {
  it("knows a paid gift from an unpaid one", () => {
    assert.equal(isPaid({ status: "succeeded" }), true);
    assert.equal(isPaid({ status: "active" }), true);
    assert.equal(isPaid({ status: "processing" }), true);
    assert.equal(isPaid({ status: "requires_payment_method" }), false);
    assert.equal(isPaid(null), false);
    assert.equal(needsBankCheck({ status: "requires_action", client_secret: "pi_x_secret_y" }), true);
    assert.equal(needsBankCheck({ status: "requires_action" }), false);
    assert.equal(needsBankCheck({ status: "succeeded", client_secret: "x" }), false);
  });

  it("pulls the readable reason out of a server error", () => {
    assert.equal(readError(new Error('{"error":"Your card was declined."}')), "Your card was declined.");
    assert.equal(readError({ error: "Payment method not found" }), "Payment method not found");
    assert.equal(readError({ error: { message: "Your card has insufficient funds." } }), "Your card has insufficient funds.");
    assert.equal(readError({ raw: { message: "No such customer" } }), "No such customer");
    assert.equal(readError(new Error("<html><body>502 Bad Gateway</body></html>")), "");
    assert.equal(readError(new Error("500")), "");
    assert.equal(readError(null), "");
    assert.equal(readError({}), "");
  });

  it("shows Stripe's card messages but not its developer errors", () => {
    assert.equal(stripeReason({ type: "card_error", message: "Your card was declined." }), "Your card was declined.");
    assert.equal(stripeReason({ type: "validation_error", message: "Your card number is incomplete." }), "Your card number is incomplete.");
    assert.equal(stripeReason({ type: "invalid_request_error", message: "The provided key does not have access to account" }), "");
    assert.equal(stripeReason(undefined), "");
  });

  it("tells a lost connection from a refusal", () => {
    assert.equal(lostConnection(new TypeError("Failed to fetch")), true);
    assert.equal(lostConnection(new Error('{"error":"Your card was declined."}')), false);
  });

  it("names a saved card or bank", () => {
    assert.equal(methodLabel({ name: "visa", last4: "4242" }), "Visa ····4242");
    assert.equal(methodLabel({ name: null, last4: null }), "");
  });
});

describe("defaultFundId", () => {
  it("starts on the general fund, not the first in the list", () => {
    const funds = [{ id: "a", name: "Benevolence Fund" }, { id: "b", name: "Building Fund" }, { id: "c", name: "General Fund" }];
    assert.equal(defaultFundId(funds), "c");
  });
  it("takes tithes or offering when there is no general fund", () => {
    assert.equal(defaultFundId([{ id: "a", name: "Missions" }, { id: "b", name: "Tithes & Offerings" }]), "b");
  });
  it("falls back to the first fund, and to nothing for an empty list", () => {
    assert.equal(defaultFundId([{ id: "a", name: "Missions" }, { id: "b", name: "Youth" }]), "a");
    assert.equal(defaultFundId([]), "");
  });
});

describe("forgetCardRequest", () => {
  it("removes the card from the giver's account", () => {
    assert.equal(forgetCardRequest("pm_1", "cus_2").endpoint, "/paymentmethods/pm_1/cus_2?provider=stripe");
  });
});
