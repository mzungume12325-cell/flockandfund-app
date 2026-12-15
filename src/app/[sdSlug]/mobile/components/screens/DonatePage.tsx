"use client";

import React, { Suspense, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Alert, Box, Button, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiHelper,
  AppearanceHelper,
  CurrencyHelper,
  DateHelper,
  Locale,
  UniqueIdHelper,
  UserHelper
} from "@churchapps/apphelper";
import {
  RecurringDonations,
  PaymentMethods,
  SavedPaymentMethod,
  MultiGatewayDonationForm,
  getPaymentProvider
} from "@churchapps/apphelper/donations";
import type { PaymentGateway } from "@churchapps/apphelper/donations";
import { NonAuthDonationWrapper } from "@churchapps/apphelper/website";
import type {
  ChurchInterface,
  DonationInterface,
  PersonInterface
} from "@churchapps/helpers";
import { CampaignProgress } from "@/components/donate/CampaignProgress";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { GiveForm } from "../GiveForm";
import { memberGivingYearLimit } from "../../helpers/givingYears";
import { currentStatementYear, parseStartMonth, statementYearLabel, statementYearOf } from "../../helpers/statementPeriod";
import { churchCurrency } from "../../helpers/churchCurrency";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { RowsSkeleton } from "../ScreenSkeleton";
import { BackVerb, BigNumber, FilterPills, PageHead, Plate, PlateSection, QuietEmpty, Row, RowList, StatusBadge, TextLink, useSliceView } from "../kit";

interface Props {
  config: ConfigurationInterface;
}

interface SubscriptionRow {
  id: string;
  plan?: { amount?: number; interval?: string; interval_count?: number; currency?: string };
  billing_cycle_anchor?: number;
  default_payment_method?: string;
  default_source?: string;
  funds?: { id: string; name: string; amount: number }[];
}

const tc = mobileTheme.colors;

// apphelper's InputBox/DisplayBox are Papers with their own padding + shadow; inside a plate section they read as nested cards.
const flatBoxes = {
  "& #donation-form, & #input-box, & #display-box": { boxShadow: "none", backgroundImage: "none", bgcolor: "transparent", p: 0, mb: 0 },
  "& #input-box-icon, & #display-box-icon": { display: "none" },
  "& #input-box-title, & #display-box-title": { ml: 0, fontSize: 12, lineHeight: "18px", fontWeight: 650, letterSpacing: "0.07em", textTransform: "uppercase", color: tc.eyebrow }
} satisfies SxProps<Theme>;

const campaignSx: SxProps<Theme> = {
  "&:empty": { display: "none" },
  "& [data-testid^='campaign-card-']": { border: 0, borderRadius: 0, p: 0, mb: 0, bgcolor: "transparent" },
  "& [data-testid^='campaign-card-'] + [data-testid^='campaign-card-']": { borderTop: `1px solid ${tc.border}`, mt: "18px", pt: "18px" }
};

const amountOf = (d: DonationInterface): number => d.fund?.amount ?? d.amount ?? 0;

const Amount = ({ value, pending }: { value: string; pending?: boolean }) => (
  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px", flex: "none" }}>
    <Typography component="span" sx={{ fontSize: 15, fontWeight: 600, color: tc.text, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
    {pending && <StatusBadge tone="warn">{Locale.label("mobile.screens.pending")}</StatusBadge>}
  </Box>
);

function DonatePageInner({ config }: Props) {
  const context = useContext(UserContext);
  const personId = context?.userChurch?.person?.id || UserHelper.currentUserChurch?.person?.id;
  const church: ChurchInterface | undefined = config?.church;
  const churchLogo = AppearanceHelper.getLogo(config?.appearance, "", "", "#FFF");
  const queryClient = useQueryClient();
  const isAuthenticated = !!context?.user?.firstName && !UniqueIdHelper.isMissing(personId);
  // Recorded cash and check gifts don't need a payment gateway; only giving online does.
  const canGiveOnline = config?.allowDonations !== false;
  const donationsEnabled = isAuthenticated;
  const pathname = usePathname() || "/mobile/donate";
  const [view, setView] = useSliceView();
  const settings = config?.appearance as Record<string, unknown> | undefined;
  // Years here are statement years (B1Admin > Settings > Giving "Statement year starts in"), so each year matches its printed statement.
  const startMonth = parseStartMonth(settings?.statementYearStartMonth);
  const currentYear = currentStatementYear(startMonth);
  const yearLimit = memberGivingYearLimit(settings);
  const historyVisible = yearLimit > 0;
  const latestYear = Math.min(currentYear, yearLimit);
  const givingNote = String(settings?.givingNote ?? "").trim();

  const [message, setMessage] = useState<string | null>(null);
  const [historyYear, setHistoryYear] = useState<string>(String(latestYear));

  const { data: allDonations = [], isLoading: donationsLoading, isError: donationsQueryFailed, refetch: refetchDonations } = useQuery<DonationInterface[]>({
    queryKey: ["donations", personId],
    queryFn: async () => {
      const data = await ApiHelper.get("/donations/my", "GivingApi");
      return Array.isArray(data) ? data : [];
    },
    enabled: donationsEnabled
  });

  // Failed with nothing saved from before: say so and offer Try again instead of "no gifts yet".
  const donationsFailed = donationsQueryFailed && allDonations.length === 0;

  interface PaymentData {
    paymentMethods: SavedPaymentMethod[];
    customerId: string | null;
    person: PersonInterface | null;
    currency: string;
    paymentGateways: PaymentGateway[];
  }

  const { data: paymentData, isLoading: isMethodsLoading, isError: methodsQueryFailed, refetch: refetchMethods } = useQuery<PaymentData>({
    queryKey: ["donate-payment-data", personId],
    queryFn: async () => {
      const gateways: PaymentGateway[] = await ApiHelper.get("/gateways", "GivingApi");
      if (!gateways?.length) {
        // No provider: churches that record gifts by hand still have a church currency setting.
        const settings: Record<string, string> = (church?.id && await ApiHelper.getAnonymous("/settings/public/" + church.id, "MembershipApi").catch((): null => null)) || {};
        return { paymentMethods: [], customerId: null, person: null, currency: churchCurrency(gateways, settings), paymentGateways: [] };
      }
      const [methodsResult, personResult] = await Promise.all([
        ApiHelper.get("/paymentmethods/personid/" + personId, "GivingApi") as Promise<{ provider?: string; customerId?: string }[]>,
        ApiHelper.get("/people/" + personId, "MembershipApi") as Promise<PersonInterface>
      ]);
      const pms: SavedPaymentMethod[] = [];
      let customerId: string | null = null;
      if (Array.isArray(methodsResult)) {
        for (const pm of methodsResult) {
          if (getPaymentProvider(pm.provider).capabilities.savedCard) pms.push(new SavedPaymentMethod(pm));
          if (pm.customerId && !customerId) customerId = pm.customerId;
        }
      }
      return { paymentMethods: pms, customerId, person: personResult || null, currency: churchCurrency(gateways), paymentGateways: gateways };
    },
    enabled: donationsEnabled && canGiveOnline,
    // Always refetch on mount — never serve stale financial state.
    staleTime: 0
  });

  // Exchange rates for the church currency, fetched and cached by the Api. Gifts keep their own currency in the
  // list; only the year totals are converted, and the rates are never supplied by the browser.
  const { data: exchangeRates = {} } = useQuery<Record<string, number>>({
    queryKey: ["donate-exchange-rates", personId],
    queryFn: async () => {
      const table = await ApiHelper.get("/donations/exchange-rates", "GivingApi");
      return table?.rates || {};
    },
    enabled: donationsEnabled
  });

  const paymentMethods = paymentData?.paymentMethods ?? null;
  const customerId = paymentData?.customerId ?? null;
  const person = paymentData?.person ?? null;
  const pageCurrency = paymentData?.currency ?? "usd";
  const paymentGateways = paymentData?.paymentGateways ?? [];
  const methodsFailed = methodsQueryFailed && !paymentData;

  const { data: subscriptions = [] } = useQuery<SubscriptionRow[]>({
    queryKey: ["donate-subscriptions", customerId],
    queryFn: async () => {
      if (!customerId) return [];
      const subResult: { data?: SubscriptionRow[] } = await ApiHelper.get(
        "/customers/" + customerId + "/subscriptions",
        "GivingApi"
      );
      const rows: SubscriptionRow[] = subResult?.data || [];
      return Promise.all(
        rows.map(async (s): Promise<SubscriptionRow> => {
          const funds: SubscriptionRow["funds"] = await ApiHelper.get(
            "/subscriptionfunds?subscriptionId=" + s.id,
            "GivingApi"
          );
          return { ...s, funds };
        })
      );
    },
    enabled: donationsEnabled && !!customerId,
    staleTime: 0
  });

  const handleDataUpdate = (msg?: string) => {
    setMessage(msg || null);
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["donations", personId] });
      queryClient.invalidateQueries({ queryKey: ["donate-payment-data", personId] });
      queryClient.invalidateQueries({ queryKey: ["donate-subscriptions", customerId] });
    }, 2000);
  };

  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 5000);
    return () => window.clearTimeout(id);
  }, [message]);

  const toChurchCurrency = (d: DonationInterface) =>
    CurrencyHelper.convertAmount(amountOf(d), d.currency || pageCurrency, pageCurrency, exchangeRates);
  const isConvertedGift = (d: DonationInterface) => {
    const giftCurrency = (d.currency || pageCurrency).toUpperCase();
    return giftCurrency !== pageCurrency.toUpperCase() && !!exchangeRates[giftCurrency];
  };
  const giftYear = (d: DonationInterface) => statementYearOf(DateHelper.toDate(d.donationDate), startMonth) ?? 0;
  const donations = useMemo(() => allDonations.filter((d) => giftYear(d) <= yearLimit), [allDonations, yearLimit, startMonth]);

  const sortedDonations = useMemo(
    () => [...donations].sort((a, b) => DateHelper.toDate(b.donationDate).getTime() - DateHelper.toDate(a.donationDate).getTime()),
    [donations]
  );

  const summarize = (list: DonationInterface[]) => ({
    total: list.reduce((sum, d) => sum + toChurchCurrency(d), 0),
    count: list.length,
    pending: list.filter((d) => d.status === "pending").length,
    isConverted: list.some(isConvertedGift)
  });

  const ytd = useMemo(
    () => summarize(donations.filter((d) => giftYear(d) === latestYear)),
    [donations, pageCurrency, exchangeRates, latestYear, startMonth]
  );

  const years = useMemo(() => {
    const set = new Set<number>([latestYear]);
    donations.forEach((d) => set.add(giftYear(d)));
    return [...set].sort((a, b) => b - a);
  }, [donations, latestYear, startMonth]);

  const historyDonations = useMemo(
    () => (historyYear === "all" ? sortedDonations : sortedDonations.filter((d) => String(giftYear(d)) === historyYear)),
    [sortedDonations, historyYear, startMonth]
  );
  const history = useMemo(() => summarize(historyDonations), [historyDonations, pageCurrency, exchangeRates]);

  const giftsLabel = (n: number) => (n === 1 ? Locale.label("mobile.giving.giftCountOne") : Locale.label("mobile.giving.giftCount")).replace("{}", String(n));

  const getSubPaymentMethod = (sub: SubscriptionRow) => {
    const pm = (paymentMethods || []).find(
      (p) => p.id === (sub.default_payment_method || sub.default_source)
    );
    if (!pm) return Locale.label("mobile.screens.paymentMethodNotFound");
    return `${pm.name} ****${pm.last4 || ""}`;
  };

  const handlePrintStatement = (year?: string) => {
    if (typeof window === "undefined") return;
    window.open("/mobile/donate/print" + (year ? "?year=" + year : ""), "_blank", "noopener,noreferrer");
  };

  const sliceHref = (slice: string) => `${pathname}?view=${slice}`;
  const backToGiving = <BackVerb label={Locale.label("mobile.giving.backToGiving")} href={pathname} />;
  const noteSection = givingNote && (
    <PlateSection>
      <Typography data-testid="giving-note" sx={{ fontSize: 14, color: tc.textSecondary, whiteSpace: "pre-line" }}>{givingNote}</Typography>
    </PlateSection>
  );
  const messageAlert = message && (
    <Alert severity="success" sx={{ mx: { xs: "12px", md: 0 }, mb: "12px", borderRadius: "10px" }}>{message}</Alert>
  );

  if (!canGiveOnline && !isAuthenticated) {
    return (
      <Box>
        <PageHead title={Locale.label("mobile.screenTitles.donation")} />
        <Plate>
          <PlateSection>
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: tc.text }}>{Locale.label("mobile.screens.givingNotSetUp")}</Typography>
            <QuietEmpty>{Locale.label("mobile.screens.givingNotSetUpBody")}</QuietEmpty>
          </PlateSection>
        </Plate>
      </Box>
    );
  }

  const donationRow = (d: DonationInterface, i: number) => {
    const method = d.method;
    const methodDetails = d.methodDetails;
    const subtitle = DateHelper.prettyDate(DateHelper.toDate(d.donationDate)) + (method ? ` · ${method}${methodDetails ? ` - ${methodDetails}` : ""}` : "");
    return (
      <Row
        key={d.id || i}
        title={d.fund?.name || "—"}
        subtitle={subtitle}
        trailing={<Amount value={CurrencyHelper.formatCurrencyWithLocale(amountOf(d), d.currency || pageCurrency)} pending={d.status === "pending"} />}
      />
    );
  };

  // Flock & Fund, Figma "My giving" (55:601): on the landing a gift reads as its day, then the fund and how it was paid.
  const giftRow = (d: DonationInterface, i: number) => {
    const day = DateHelper.toDate(d.donationDate).toLocaleDateString(undefined, { month: "long", day: "numeric" });
    return (
      <Row
        key={d.id || i}
        title={day}
        subtitle={[d.fund?.name, d.method].filter(Boolean).join(" · ") || undefined}
        trailing={<Amount value={CurrencyHelper.formatCurrencyWithLocale(amountOf(d), d.currency || pageCurrency)} pending={d.status === "pending"} />}
      />
    );
  };
  // The next time a recurring gift is taken, counted on from the day it started.
  const nextGiftDay = (sub: SubscriptionRow): string | null => {
    if (!sub.billing_cycle_anchor) return null;
    const unit = sub.plan?.interval || "month";
    const step = Math.max(1, sub.plan?.interval_count || 1);
    const next = new Date(sub.billing_cycle_anchor * 1000);
    const now = Date.now();
    for (let i = 0; i < 2000 && next.getTime() <= now; i++) {
      if (unit === "day") next.setDate(next.getDate() + step);
      else if (unit === "week") next.setDate(next.getDate() + 7 * step);
      else if (unit === "year") next.setFullYear(next.getFullYear() + step);
      else next.setMonth(next.getMonth() + step);
    }
    return next.getTime() > now ? next.toLocaleDateString(undefined, { month: "long", day: "numeric" }) : null;
  };

  if (!isAuthenticated) {
    return (
      <Box>
        <PageHead
          title={Locale.label("mobile.screenTitles.donation")}
          lede={Locale.label("mobile.screens.supportChurch").replace("{}", church?.name || Locale.label("mobile.screens.ourChurch"))}
        />
        {messageAlert}
        <Plate>
          <PlateSection sx={flatBoxes}>
            {church?.id
              ? <NonAuthDonationWrapper churchId={church.id} showHeader={false} churchLogo={churchLogo} mainContainerCssProps={{ sx: { boxShadow: "none", padding: 0 } }} />
              : <QuietEmpty>{Locale.label("mobile.screens.unableToLoadChurch")}</QuietEmpty>}
          </PlateSection>
          <PlateSection>
            <Typography sx={{ fontSize: 14, color: tc.textSecondary }}>
              {Locale.label("mobile.screens.alreadyHaveAccount")}{" "}
              <TextLink href="/mobile/login?returnUrl=/mobile/donate">{Locale.label("mobile.screens.signInToManageGifts")}</TextLink>
            </Typography>
          </PlateSection>
        </Plate>
      </Box>
    );
  }

  if (view === "give" && canGiveOnline) {
    // Flock & Fund: Stripe churches (their own key or Connect) get our give form, Figma 5:2. Any other provider keeps the shared form.
    const giveGateway = paymentGateways.find((g) => g.enabled !== false);
    if (!isMethodsLoading && giveGateway && (giveGateway.provider || "").toLowerCase() === "stripe") {
      return (
        <Box>
          {backToGiving}
          <PageHead title={Locale.label("mobile.giving.give")} lede={church?.name} />
          {noteSection && <Plate sx={{ mb: "20px" }}>{noteSection}</Plate>}
          <GiveForm
            church={church!}
            churchLogo={churchLogo}
            person={person}
            customerId={customerId}
            paymentMethods={paymentMethods || []}
            gateway={giveGateway}
            onGiven={() => handleDataUpdate()}
            onDone={() => setView("")}
          />
        </Box>
      );
    }
    return (
      <Box>
        {backToGiving}
        <PageHead title={Locale.label("mobile.giving.give")} />
        {messageAlert}
        <Plate>
          {noteSection}
          <PlateSection sx={flatBoxes}>
            {isMethodsLoading
              ? <QuietEmpty>{Locale.label("mobile.screens.loadingForm")}</QuietEmpty>
              : (
                // The slice can open on cached methods; remount when the refetch changes them so the form picks its default again.
                <MultiGatewayDonationForm
                  key={(paymentMethods || []).map((pm) => pm.id).join(",")}
                  person={person!}
                  customerId={customerId!}
                  paymentMethods={paymentMethods || []}
                  paymentGateways={paymentGateways}
                  donationSuccess={handleDataUpdate}
                  church={church!}
                  churchLogo={churchLogo}
                />
              )}
          </PlateSection>
        </Plate>
      </Box>
    );
  }

  if (view === "manage" && canGiveOnline) {
    return (
      <Box>
        {backToGiving}
        <PageHead title={Locale.label("mobile.giving.manageTitle")} />
        {messageAlert}
        <Plate>
          {isMethodsLoading || methodsFailed
            ? <PlateSection>{methodsFailed ? <LoadErrorAlert onRetry={() => refetchMethods()} /> : <RowsSkeleton rows={2} />}</PlateSection>
            : (
              <>
                {subscriptions.length > 0 && (
                  <PlateSection sx={{ ...flatBoxes, "& #display-box-content": { overflowX: "auto !important" }, "& .MuiTable-root": { minWidth: 600 } }}>
                    <RecurringDonations customerId={customerId!} paymentMethods={paymentMethods || []} appName="B1App" dataUpdate={handleDataUpdate} />
                  </PlateSection>
                )}
                <PlateSection sx={flatBoxes}>
                  <PaymentMethods person={person!} customerId={customerId!} paymentMethods={paymentMethods || []} appName="B1App" dataUpdate={handleDataUpdate} />
                </PlateSection>
              </>
            )}
        </Plate>
      </Box>
    );
  }

  if (view === "history" && historyVisible) {
    const months: { key: string; label: string; items: DonationInterface[] }[] = [];
    historyDonations.forEach((d) => {
      const dt = DateHelper.toDate(d.donationDate);
      const key = `${dt.getFullYear()}-${dt.getMonth()}`;
      let group = months[months.length - 1];
      if (!group || group.key !== key) {
        group = { key, label: dt.toLocaleDateString(undefined, historyYear === "all" ? { month: "long", year: "numeric" } : { month: "long" }), items: [] };
        months.push(group);
      }
      group.items.push(d);
    });
    const yearOptions = [...years.map((y) => ({ value: String(y), label: statementYearLabel(y, startMonth) })), { value: "all", label: Locale.label("mobile.giving.allYears") }];
    return (
      <Box>
        {backToGiving}
        <PageHead title={Locale.label("mobile.screens.tabHistory")} />
        <Plate>
          {noteSection}
          <PlateSection>
            <FilterPills options={yearOptions} value={historyYear} onChange={setHistoryYear} label={Locale.label("mobile.giving.years")} />
            {donationsLoading || donationsFailed
              ? <Box sx={{ mt: "14px" }}>{donationsFailed ? <LoadErrorAlert onRetry={() => refetchDonations()} /> : <RowsSkeleton rows={3} />}</Box>
              : (
                <Box sx={{ mt: "14px", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                  <Box>
                    <Box data-testid="giving-period-total"><BigNumber>{CurrencyHelper.formatCurrencyWithLocale(history.total, pageCurrency)}</BigNumber></Box>
                    <Typography sx={{ fontSize: 13.5, color: tc.textSecondary }}>
                      {giftsLabel(history.count)}{history.pending > 0 && ` · ${Locale.label("mobile.giving.pendingCount").replace("{}", String(history.pending))}`}
                    </Typography>
                    {history.isConverted && (
                      <Typography data-testid="giving-period-converted-note" sx={{ fontSize: 13.5, color: tc.textSecondary }}>{Locale.label("mobile.screens.convertedAtCurrentRates")}</Typography>
                    )}
                  </Box>
                  {historyYear !== "all" && history.count > 0 && (
                    <TextLink onClick={() => handlePrintStatement(historyYear)}>{Locale.label("mobile.screens.printStatement")}</TextLink>
                  )}
                </Box>
              )}
          </PlateSection>
          {!donationsLoading && !donationsFailed && historyDonations.length === 0 && (
            <PlateSection><QuietEmpty>{Locale.label("mobile.screens.noRecentTransactions")}</QuietEmpty></PlateSection>
          )}
          {months.map((m) => (
            <PlateSection key={m.key} title={m.label}>
              <RowList>{m.items.map(donationRow)}</RowList>
            </PlateSection>
          ))}
        </Plate>
      </Box>
    );
  }

  const recent = sortedDonations.slice(0, 5);
  const primarySx = { display: "flex", mx: { xs: "16px", md: 0 }, mt: "16px", width: { xs: "calc(100% - 32px)", md: "100%" }, minHeight: 52, fontSize: 16, fontWeight: 600 };

  return (
    <Box>
      <PageHead title={Locale.label("mobile.screenTitles.donation")} lede={church?.name} />
      {messageAlert}
      {historyVisible && (
        <Box data-testid="giving-total-card" sx={{ mx: { xs: "16px", md: 0 }, mb: "12px", p: "16px", borderRadius: "16px", bgcolor: tc.goldBg }}>
          <Typography sx={{ fontSize: 14, color: tc.textSecondary }}>{Locale.label("mobile.giving.givenIn").replace("{}", statementYearLabel(latestYear, startMonth))}</Typography>
          <Box data-testid="giving-ytd-total"><BigNumber>{CurrencyHelper.formatCurrencyWithLocale(ytd.total || 0, pageCurrency)}</BigNumber></Box>
          {ytd.isConverted && (
            <Typography data-testid="giving-ytd-converted-note" sx={{ fontSize: 13.5, color: tc.textSecondary }}>{Locale.label("mobile.screens.convertedAtCurrentRates")}</Typography>
          )}
          {donations.length > 0 && <TextLink onClick={() => handlePrintStatement(String(latestYear))}>{Locale.label("mobile.giving.myStatement")}</TextLink>}
        </Box>
      )}
      {canGiveOnline && subscriptions.map((sub) => {
        const subCurrency = sub.plan?.currency || pageCurrency;
        const funds = (sub.funds || []).map((f) => f.name).join(", ");
        const amount = CurrencyHelper.formatCurrencyWithLocale((sub.plan?.amount || 0) / 100, subCurrency);
        const monthly = (sub.plan?.interval || "month") === "month" && (sub.plan?.interval_count || 1) === 1;
        const next = nextGiftDay(sub);
        return (
          <Box key={sub.id} data-testid="giving-recurring-card" sx={{ mx: { xs: "16px", md: 0 }, mb: "12px", p: "14px 16px", borderRadius: "16px", border: `1px solid ${tc.border}`, bgcolor: tc.surface, display: "flex", alignItems: "center", gap: "12px" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 12, lineHeight: "18px", fontWeight: 650, letterSpacing: "0.07em", textTransform: "uppercase", color: tc.goldText }}>{Locale.label(monthly ? "mobile.giving.monthlyGift" : "mobile.giving.recurringGift")}</Typography>
              <Typography sx={{ fontSize: 16, fontWeight: 600, color: tc.text }}>{funds ? Locale.label("mobile.giving.giftTo").replace("{amount}", amount).replace("{fund}", funds) : amount}</Typography>
              <Typography sx={{ fontSize: 13.5, color: tc.textSecondary }}>{[next && Locale.label("mobile.giving.nextOn").replace("{}", next), getSubPaymentMethod(sub)].filter(Boolean).join(" · ")}</Typography>
            </Box>
            <Button variant="outlined" href={sliceHref("manage")} sx={{ flex: "none" }}>{Locale.label("mobile.giving.change")}</Button>
          </Box>
        );
      })}
      <Plate>
        {noteSection}
        {!canGiveOnline && (
          <PlateSection><QuietEmpty>{Locale.label("mobile.screens.onlineGivingNotSetUp")}</QuietEmpty></PlateSection>
        )}
        {historyVisible && (
          <PlateSection
            title={latestYear === currentYear ? Locale.label("mobile.giving.thisYear") : statementYearLabel(latestYear, startMonth)}
            action={<TextLink href={sliceHref("history")}>{Locale.label("mobile.giving.allHistory")}</TextLink>}
          >
            {donationsLoading && <RowsSkeleton rows={3} />}
            {!donationsLoading && donationsFailed && <LoadErrorAlert onRetry={() => refetchDonations()} />}
            {!donationsLoading && !donationsFailed && recent.length === 0 && <QuietEmpty>{Locale.label("mobile.screens.donationsWillAppear")}</QuietEmpty>}
            {recent.length > 0 && <RowList>{recent.map(giftRow)}</RowList>}
          </PlateSection>
        )}

        {canGiveOnline && <PlateSection title={Locale.label("mobile.giving.paymentMethods")} action={<TextLink href={sliceHref("manage")}>{Locale.label("mobile.screens.tabManage")}</TextLink>}>
          {isMethodsLoading && <RowsSkeleton rows={1} />}
          {!isMethodsLoading && methodsFailed && <LoadErrorAlert onRetry={() => refetchMethods()} />}
          {!isMethodsLoading && !methodsFailed && !paymentMethods?.length && <QuietEmpty>{Locale.label("mobile.giving.noPaymentMethods")}</QuietEmpty>}
          {!!paymentMethods?.length && (
            <RowList>
              {paymentMethods.map((pm) => (
                <Row
                  key={pm.id}
                  leading={pm.type === "bank" ? <AccountBalanceIcon sx={{ color: tc.textSecondary }} /> : <CreditCardIcon sx={{ color: tc.textSecondary }} />}
                  title={pm.type === "paypal" ? (pm.email || pm.name) : `${pm.name || ""} ****${pm.last4 || ""}`}
                  subtitle={pm.exp_month && pm.exp_year ? `${String(pm.exp_month).padStart(2, "0")}/${String(pm.exp_year).slice(-2)}` : undefined}
                />
              ))}
            </RowList>
          )}
        </PlateSection>}

        {church?.id && (
          <PlateSection sx={campaignSx}>
            <CampaignProgress churchId={church.id} isAuthenticated={isAuthenticated} currency={pageCurrency} />
          </PlateSection>
        )}
      </Plate>
      {canGiveOnline && (
        <Button variant="contained" data-testid="giving-give" onClick={() => setView("give")} sx={primarySx}>
          {Locale.label(donations.length > 0 ? "mobile.giving.giveAgain" : "mobile.giving.give")}
        </Button>
      )}
    </Box>
  );
}

export const DonatePage = (props: Props) => (
  <Suspense>
    <DonatePageInner {...props} />
  </Suspense>
);
