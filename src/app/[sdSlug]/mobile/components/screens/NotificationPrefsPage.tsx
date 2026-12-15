"use client";

// Flock & Fund: Notification settings, built from the Figma design (notification settings 93:221, quiet hours 93:344):
// how the church reaches you as switch rows, email and the daily push limit as choice rows, quiet hours in a sheet,
// and the kinds of news with a chip for each way. Saving sends what the stock screen sent, field for field
// (scripts/fixtures/member-rest-stock-requests.json): nothing is saved until Save changes.
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, CircularProgress, MenuItem, Select, Skeleton, Snackbar, Alert, Switch, TextField, Typography } from "@mui/material";
import type { SelectChangeEvent } from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import CheckIcon from "@mui/icons-material/Check";
import { ApiHelper, DateHelper, Locale } from "@churchapps/apphelper";
import { useQuery } from "@tanstack/react-query";
import UserContext from "@/context/UserContext";
import { mobileTheme } from "../mobileTheme";
import { PageHead, Sheet } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, screenSx } from "../ListCard";
import { isClock, quietHoursWords } from "../../helpers/memberRest";
import { TextsConsentCard } from "../TextsConsentCard";

interface CategoryChannels {
  push: boolean;
  email: boolean;
  in_app: boolean;
  sms: boolean;
}

interface NotificationCategory {
  categoryKey: string;
  displayName: string;
  tier: 0 | 1 | 2;
  locked: boolean;
  allowedChannels: string[];
  channels: CategoryChannels;
}

interface NotificationPrefs {
  allowPush: boolean;
  allowSms: boolean;
  emailFrequency: "never" | "individual" | "daily";
  masterMute: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  timeZone: string | null;
  maxPushPerDay: number | null;
  categories: NotificationCategory[];
}

type ChannelKey = "push" | "email" | "in_app" | "sms";

interface Override {
  categoryKey: string;
  channel: ChannelKey;
  optedIn: boolean;
}

const PUSH_CAP_OPTIONS = [3, 5, 10, 20];

const tc = mobileTheme.colors;

// Figma "Chip": a way of reaching you for one kind of news; filled with a tick when on.
const ChannelChip = ({ on, disabled, label, ariaLabel, onToggle, testId }: { on: boolean; disabled?: boolean; label: string; ariaLabel: string; onToggle: () => void; testId?: string }) => (
  <Box
    component="button"
    type="button"
    role="checkbox"
    aria-checked={on}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={onToggle}
    data-testid={testId}
    sx={{
      minHeight: 44,
      minWidth: 44,
      display: "inline-flex",
      alignItems: "center",
      gap: "4px",
      px: "14px",
      borderRadius: 999,
      border: `1px solid ${on ? "transparent" : tc.control}`,
      bgcolor: on ? tc.chip : "transparent",
      color: on ? tc.onChip : tc.textSecondary,
      fontSize: 13.5,
      fontWeight: on ? 600 : 500,
      fontFamily: "inherit",
      whiteSpace: "nowrap",
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.6 : 1,
      transition: "background-color 160ms ease, color 160ms ease",
      "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 }
    }}
  >
    {on && <CheckIcon aria-hidden sx={{ fontSize: 16 }} />}
    {label}
  </Box>
);

const rowWordsSx = { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" } as const;
const labelSx = { fontSize: 15, lineHeight: "22px", color: tc.text, overflowWrap: "anywhere" } as const;
const lineSx = { fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" } as const;

/** A row with a switch: the whole row is the label, so a tap anywhere on it flips the switch. */
// The switch's own hidden input is three times its width by default and pokes past the screen edge; the row's label is the tap target.
const switchSx = { flex: "none", "& .MuiSwitch-switchBase .MuiSwitch-input": { left: 0, width: "100%" } };
// The select keeps a hidden native input only for form checks, which this screen does not use.
const hideNativeInput = { "& .MuiSelect-nativeInput": { display: "none" } };

const SwitchRow = ({ label, line, checked, onChange, testId }: { label: string; line: string; checked: boolean; onChange: (v: boolean) => void; testId?: string }) => (
  <Box component="label" sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 56, pl: "12px", pr: "4px", py: "8px", boxSizing: "border-box", cursor: "pointer" }}>
    <Box sx={rowWordsSx}>
      <Typography component="span" sx={{ ...labelSx, fontWeight: 600 }}>{label}</Typography>
      <Typography component="span" sx={lineSx}>{line}</Typography>
    </Box>
    <Switch checked={checked} onChange={(e) => onChange(e.target.checked)} slotProps={{ input: { "aria-label": label } }} data-testid={testId} sx={switchSx} />
  </Box>
);

/** A row whose value is picked from a short list: the words on the left, the choice on the right. */
const ChoiceRow = ({ label, value, onChange, options, testId }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; testId: string }) => {
  const id = React.useId();
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 48, pl: "12px", pr: "4px", boxSizing: "border-box" }}>
      <Typography component="span" id={id} sx={{ ...labelSx, flex: 1, minWidth: 0 }}>{label}</Typography>
      <Select
        variant="standard"
        disableUnderline
        value={value}
        onChange={(e: SelectChangeEvent<string>) => onChange(e.target.value)}
        inputProps={{ "aria-labelledby": id }}
        SelectDisplayProps={{ "data-testid": testId } as React.HTMLAttributes<HTMLDivElement>}
        sx={{ ...hideNativeInput, flex: "none", maxWidth: "60%", minHeight: 44, fontSize: 14, fontWeight: 500, color: tc.textSecondary, "& .MuiSelect-select": { py: "11px", pr: "28px !important", pl: "8px" }, "& .MuiSelect-icon": { color: tc.textSecondary } }}
      >
        {options.map((o) => <MenuItem key={o.value} value={o.value} sx={{ minHeight: 44 }}>{o.label}</MenuItem>)}
      </Select>
    </Box>
  );
};

export const NotificationPrefsPage = () => {
  const context = useContext(UserContext);
  const loggedIn = !!context?.user?.firstName;

  const deviceZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return "";
    }
  }, []);

  const [masterMute, setMasterMute] = useState(false);
  const [quietStart, setQuietStart] = useState("");
  const [quietEnd, setQuietEnd] = useState("");
  const [timeZone, setTimeZone] = useState("");
  const [allowPush, setAllowPush] = useState(true);
  const [allowSms, setAllowSms] = useState(false);
  const [maxPushPerDay, setMaxPushPerDay] = useState<number | null>(null);
  const [emailFrequency, setEmailFrequency] = useState<"never" | "individual" | "daily">("individual");
  const [overrides, setOverrides] = useState<Map<string, boolean>>(new Map());
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [snack, setSnack] = useState<{ open: boolean; msg: string; severity: "success" | "error" }>({ open: false, msg: "", severity: "success" });
  const [quietSheet, setQuietSheet] = useState<{ start: string; end: string; zone: string } | null>(null);

  const displayChannels: { key: ChannelKey; label: string }[] = [
    { key: "push", label: Locale.label("mobile.notificationPrefs.channelPush") },
    { key: "email", label: Locale.label("mobile.notificationPrefs.channelEmail") },
    { key: "in_app", label: Locale.label("mobile.notificationPrefs.channelInTheApp") }
  ];

  // Texts only exist when the church has a texting provider.
  const { data: textingStatus } = useQuery<{ enabled?: boolean }>({
    queryKey: ["textingStatus", context?.userChurch?.church?.id],
    queryFn: () => ApiHelper.get("/texting/status", "MessagingApi"),
    enabled: loggedIn
  });
  const textingEnabled = !!textingStatus?.enabled;
  if (textingEnabled) displayChannels.push({ key: "sms", label: Locale.label("mobile.notificationPrefs.channelSms") });

  const { data: prefs, isLoading, isError, refetch } = useQuery<NotificationPrefs>({
    queryKey: ["notificationPrefs", context?.user?.id],
    queryFn: () => ApiHelper.get("/notificationpreferences/my", "MessagingApi"),
    enabled: loggedIn
  });

  const applyPrefs = React.useCallback((p: NotificationPrefs) => {
    setMasterMute(!!p.masterMute);
    setQuietStart(p.quietHoursStart || "");
    setQuietEnd(p.quietHoursEnd || "");
    setTimeZone(p.timeZone || deviceZone);
    setAllowPush(!!p.allowPush);
    setAllowSms(!!p.allowSms);
    setMaxPushPerDay(p.maxPushPerDay ?? null);
    setEmailFrequency(p.emailFrequency || "individual");
    setOverrides(new Map());
  }, [deviceZone]);

  useEffect(() => {
    if (prefs) applyPrefs(prefs);
  }, [prefs, applyPrefs]);

  const timeZones = useMemo(() => {
    const supported: string[] = typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [];
    const all = supported.length ? [...supported] : [deviceZone].filter(Boolean);
    if (timeZone && !all.includes(timeZone)) all.unshift(timeZone);
    return all;
  }, [deviceZone, timeZone]);

  // Category names come from the API in English; translate by key and fall back to the server name for new categories.
  const categoryName = (cat: { categoryKey: string; displayName: string }) => Locale.label("mobile.notificationPrefs.categoryNames." + cat.categoryKey, cat.displayName);
  const overrideKey = (categoryKey: string, channel: ChannelKey) => `${categoryKey}::${channel}`;

  const resolvedChannel = (cat: NotificationCategory, channel: ChannelKey): boolean => {
    const k = overrideKey(cat.categoryKey, channel);
    if (overrides.has(k)) return overrides.get(k)!;
    return cat.channels[channel];
  };

  const handleChannelToggle = (cat: NotificationCategory, channel: ChannelKey) => {
    if (cat.locked) return;
    const current = resolvedChannel(cat, channel);
    setOverrides((prev) => {
      const next = new Map(prev);
      next.set(overrideKey(cat.categoryKey, channel), !current);
      return next;
    });
  };

  const buildSavePayload = () => {
    const overrideList: Override[] = [];
    overrides.forEach((optedIn, key) => {
      const [categoryKey, channel] = key.split("::");
      overrideList.push({ categoryKey, channel: channel as ChannelKey, optedIn });
    });
    return {
      allowPush,
      ...(textingEnabled ? { allowSms } : {}),
      emailFrequency,
      masterMute,
      quietHoursStart: quietStart || null,
      quietHoursEnd: quietEnd || null,
      timeZone: timeZone || null,
      maxPushPerDay,
      overrides: overrideList
    };
  };

  const isDirty = !!prefs && (
    masterMute !== !!prefs.masterMute
    || allowPush !== !!prefs.allowPush
    || allowSms !== !!prefs.allowSms
    || maxPushPerDay !== (prefs.maxPushPerDay ?? null)
    || emailFrequency !== (prefs.emailFrequency || "individual")
    || quietStart !== (prefs.quietHoursStart || "")
    || quietEnd !== (prefs.quietHoursEnd || "")
    || timeZone !== (prefs.timeZone || deviceZone)
    || overrides.size > 0
  );

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await ApiHelper.post("/notificationpreferences/", buildSavePayload(), "MessagingApi");
      await refetch();
      setOverrides(new Map());
      setSnack({ open: true, msg: Locale.label("mobile.notificationPrefs.savedChanges"), severity: "success" });
    } catch {
      setSnack({ open: true, msg: Locale.label("mobile.notificationPrefs.saveFailedPlain"), severity: "error" });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const openQuietSheet = () => setQuietSheet({ start: quietStart, end: quietEnd, zone: timeZone });
  const cancelQuietSheet = () => {
    if (quietSheet) {
      setQuietStart(quietSheet.start);
      setQuietEnd(quietSheet.end);
      setTimeZone(quietSheet.zone);
    }
    setQuietSheet(null);
  };
  // One end without the other means no quiet hours at all to the server; say so before it is saved that way.
  const quietHalf = (quietStart === "") !== (quietEnd === "");
  const quietBad = !isClock(quietStart) || !isClock(quietEnd) || quietHalf;

  const churchName = context?.userChurch?.church?.name;

  if (!loggedIn) {
    return (
      <Box sx={screenSx}>
        <PageHead title={Locale.label("mobile.notificationPrefs.signedOutTitle")} lede={Locale.label("mobile.notificationPrefs.signedOutBody")} sx={headSx}>
          <Button variant="contained" href="/mobile/login?returnUrl=/mobile/notificationPrefs">{Locale.label("mobile.screens.signIn")}</Button>
        </PageHead>
      </Box>
    );
  }

  const head = (
    <PageHead
      title={Locale.label("mobile.me.notificationSettings")}
      lede={churchName ? Locale.label("mobile.notificationPrefs.lede").replace("{}", churchName) : undefined}
      sx={headSx}
    />
  );

  if (isLoading) {
    return (
      <Box data-testid="prefs-loading" sx={screenSx}>
        {head}
        <Box sx={{ ...cardSx, p: "8px 12px" }}>{[0, 1, 2, 3].map((k) => <Skeleton key={k} variant="text" height={44} />)}</Box>
      </Box>
    );
  }

  if (!prefs && isError) {
    return (
      <Box sx={screenSx}>
        {head}
        <Box data-testid="prefs-load-error" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          <Notice tone="error">{Locale.label("mobile.notificationPrefs.loadError")}</Notice>
          <Button variant="outlined" data-testid="prefs-retry" onClick={() => refetch()}>{Locale.label("mobile.sermons.tryAgain")}</Button>
        </Box>
      </Box>
    );
  }

  const categories = prefs?.categories || [];
  const quietWords = quietHoursWords(quietStart, quietEnd, Locale.label("mobile.notificationPrefs.to"), DateHelper.locale);

  return (
    <Box data-testid="prefs-screen" sx={screenSx}>
      {head}

      <TextsConsentCard
        churchName={churchName || ""}
        personId={context?.person?.id || context?.userChurch?.person?.id}
        onAgreedChange={(agreed) => {
          // The server already set the text preference to match; keep this screen's copy in step without
          // throwing away changes the member has not saved yet.
          setAllowSms(agreed);
          if (prefs) prefs.allowSms = agreed;
        }}
      />

      <ListSection title={Locale.label("mobile.notificationPrefs.howWeReachYou")} testId="prefs-delivery">
        <ListCard>
          <SwitchRow label={Locale.label("mobile.notificationPrefs.pushNotifications")} line={Locale.label("mobile.notificationPrefs.pushLine")} checked={allowPush} onChange={setAllowPush} testId="prefs-allow-push" />
          <SwitchRow label={Locale.label("mobile.notificationPrefs.pauseAll")} line={Locale.label("mobile.notificationPrefs.pauseAllHelp")} checked={masterMute} onChange={setMasterMute} testId="prefs-mute" />
          <ChoiceRow
            label={Locale.label("mobile.notificationPrefs.pushPerDay")}
            value={maxPushPerDay === null ? "none" : String(maxPushPerDay)}
            onChange={(v) => setMaxPushPerDay(v === "none" ? null : Number(v))}
            options={[{ value: "none", label: Locale.label("mobile.notificationPrefs.unlimited") }, ...PUSH_CAP_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))]}
            testId="prefs-push-cap"
          />
        </ListCard>
      </ListSection>

      <ListSection title={Locale.label("mobile.notificationPrefs.channelEmail")} testId="prefs-email">
        <ListCard>
          <ChoiceRow
            label={Locale.label("mobile.notificationPrefs.emailMe")}
            value={emailFrequency}
            onChange={(v) => setEmailFrequency(v as typeof emailFrequency)}
            options={[
              { value: "individual", label: Locale.label("mobile.notificationPrefs.emailEach") },
              { value: "daily", label: Locale.label("mobile.notificationPrefs.emailDaily") },
              { value: "never", label: Locale.label("mobile.notificationPrefs.freqNever") }
            ]}
            testId="prefs-email-frequency"
          />
        </ListCard>
      </ListSection>

      <ListSection title={Locale.label("mobile.notificationPrefs.quietHoursHeading")} testId="prefs-quiet">
        <ListCard>
          <ListRow
            onClick={openQuietSheet}
            data-testid="notification-prefs-quiet-change"
            label={Locale.label("mobile.notificationPrefs.quietHoursHeading")}
            line={quietWords ? [Locale.label("mobile.notificationPrefs.noAlerts").replace("{}", quietWords), timeZone].filter(Boolean).join(" · ") : Locale.label("mobile.notificationPrefs.quietHoursOff")}
            value={Locale.label("mobile.screens.change")}
            chevron
          />
        </ListCard>
      </ListSection>

      {categories.length > 0 && (
        <ListSection title={Locale.label("mobile.notificationPrefs.whatToSend")} testId="prefs-kinds">
          <Typography sx={{ ...lineSx, color: tc.textSecondary }}>{Locale.label("mobile.notificationPrefs.whatToSendHelp")}</Typography>
          <ListCard>
            {categories.map((cat) => (
              <Box key={cat.categoryKey} data-testid="notification-category" sx={{ display: "flex", flexDirection: "column", gap: "8px", p: "12px" }}>
                <Typography component="h3" sx={{ ...labelSx, fontWeight: 600, display: "flex", alignItems: "center", gap: "6px", m: 0 }}>
                  {cat.locked && <LockIcon aria-hidden sx={{ fontSize: 15, color: tc.textSecondary }} />}
                  {categoryName(cat)}
                </Typography>
                {cat.locked && <Typography sx={lineSx}>{Locale.label("mobile.notificationPrefs.lockedLine")}</Typography>}
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {displayChannels.filter((ch) => cat.allowedChannels.includes(ch.key)).map((ch) => (
                    <ChannelChip
                      key={ch.key}
                      on={resolvedChannel(cat, ch.key)}
                      disabled={cat.locked}
                      label={ch.label}
                      ariaLabel={`${categoryName(cat)}: ${ch.label}`}
                      onToggle={() => handleChannelToggle(cat, ch.key)}
                      testId={`chip-${cat.categoryKey}-${ch.key}`}
                    />
                  ))}
                </Box>
              </Box>
            ))}
          </ListCard>
        </ListSection>
      )}

      <Box sx={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <Button variant="contained" onClick={handleSave} disabled={saving || !isDirty} data-testid="prefs-save" sx={{ flex: 1, minHeight: 48 }}>
          {saving ? <CircularProgress size={20} sx={{ color: "inherit" }} /> : Locale.label("mobile.notificationPrefs.saveChanges")}
        </Button>
        {isDirty && (
          <Button variant="outlined" onClick={() => prefs && applyPrefs(prefs)} disabled={saving} data-testid="prefs-undo" sx={{ minHeight: 48 }}>
            {Locale.label("mobile.notificationPrefs.undo")}
          </Button>
        )}
      </Box>

      <Sheet
        open={!!quietSheet}
        onClose={cancelQuietSheet}
        title={Locale.label("mobile.notificationPrefs.quietHoursHeading")}
        actions={(
          <>
            <Button variant="outlined" onClick={cancelQuietSheet} sx={{ flex: 1 }}>{Locale.label("common.cancel")}</Button>
            <Button variant="contained" onClick={() => setQuietSheet(null)} disabled={quietBad} data-testid="quiet-done" sx={{ flex: 1 }}>{Locale.label("mobile.screens.done")}</Button>
          </>
        )}
      >
        <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary, mb: "16px" }}>{Locale.label("mobile.notificationPrefs.quietHoursExplain")}</Typography>
        <Box sx={{ display: "flex", gap: "12px", pt: "6px" }}>
          <TextField
            type="time"
            label={Locale.label("mobile.notificationPrefs.starts")}
            value={quietStart}
            onChange={(e) => setQuietStart(e.target.value)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { "data-testid": "quiet-start", step: 60 } }}
            fullWidth
          />
          <TextField
            type="time"
            label={Locale.label("mobile.notificationPrefs.ends")}
            value={quietEnd}
            onChange={(e) => setQuietEnd(e.target.value)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { "data-testid": "quiet-end", step: 60 } }}
            fullWidth
          />
        </Box>
        {quietHalf && <Box sx={{ mt: "8px" }}><Notice tone="error" testId="quiet-half">{Locale.label("mobile.notificationPrefs.quietBothEnds")}</Notice></Box>}
        <Box sx={{ mt: "16px", display: "flex", flexDirection: "column", gap: "4px" }}>
          <Typography component="label" htmlFor="quiet-zone" sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 600, color: tc.textSecondary }}>{Locale.label("mobile.notificationPrefs.timeZone")}</Typography>
          <Select
            id="quiet-zone"
            value={timeZone}
            onChange={(e: SelectChangeEvent<string>) => setTimeZone(e.target.value)}
            SelectDisplayProps={{ "data-testid": "quiet-zone" } as React.HTMLAttributes<HTMLDivElement>}
            MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
            fullWidth
            sx={hideNativeInput}
          >
            {timeZones.map((tz) => (
              <MenuItem key={tz} value={tz}>{tz}</MenuItem>
            ))}
          </Select>
        </Box>
      </Sheet>

      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: "calc(88px + var(--safe-bottom, 0px))", md: 24 } }}
      >
        <Alert severity={snack.severity} data-testid="prefs-snack" onClose={() => setSnack((s) => ({ ...s, open: false }))} sx={{ width: "100%" }}>
          {snack.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};
