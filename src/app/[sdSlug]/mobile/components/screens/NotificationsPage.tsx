"use client";

// Flock & Fund: the member Notifications screen, built from the Figma design (notifications 55:538, list row 52:13):
// new ones under New with a gold dot, the rest under Earlier, then messages and the settings for this device.
// What it asks of the server is what the stock screen asked: opening the list is what marks it read.
import React, { useContext } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, Skeleton, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { ApiHelper, Locale } from "@churchapps/apphelper";
import { DateHelper } from "@churchapps/helpers";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { WebPushHelper } from "@/helpers";
import { mobileTheme, onBackgroundVars } from "../mobileTheme";
import { formatRelative, deriveNotificationUrl } from "../util";
import { useNotificationDiagnostics } from "../../hooks/useNotificationDiagnostics";
import { openExternal } from "../../helpers/dashboardLinks";
import { PageHead, QuietEmpty, SignInPrompt } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, pressSx, screenSx } from "../ListCard";
import { notificationKind, notificationLine, notificationWhen, splitNotifications, type NoticeKind } from "../../helpers/memberSermons";
import { ConversationAvatar, conversationHref, fetchConversations, type Conversation, type NotificationItem } from "../NotificationBellMenu";

interface Props {
  config?: ConfigurationInterface;
}

const TEASER_COUNT = 3;

const hiddenSx = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" } as const;

const KIND_KEYS: Record<Exclude<NoticeKind, "">, string> = {
  message: "mobile.inbox.kindMessage",
  announcement: "mobile.inbox.kindAnnouncement",
  group: "mobile.inbox.kindGroup",
  serving: "mobile.inbox.kindServing",
  task: "mobile.inbox.kindTask",
  event: "mobile.inbox.kindEvent",
  giving: "mobile.inbox.kindGiving",
  checkin: "mobile.inbox.kindCheckin",
  form: "mobile.inbox.kindForm"
};

export const NotificationsPage = ({ config: _config }: Props) => {
  const tc = mobileTheme.colors;
  const router = useRouter();
  const context = useContext(UserContext);
  const queryClient = useQueryClient();
  const loggedIn = !!context?.user?.firstName;
  const myPersonId = context?.person?.id;
  const [pushBusy, setPushBusy] = React.useState(false);
  const [clearAllOpen, setClearAllOpen] = React.useState(false);
  const { diagnostics, refresh: refreshPushStatus } = useNotificationDiagnostics(loggedIn);

  const handleTogglePush = async () => {
    if (WebPushHelper.requiresInstallForPush()) {
      router.push("/mobile/install");
      return;
    }

    setPushBusy(true);
    try {
      if (diagnostics.hasSubscription) await WebPushHelper.unsubscribe();
      else {
        const subscription = await WebPushHelper.subscribe();
        if (!subscription && WebPushHelper.getPermissionState() === "granted") {
          throw new Error("Permission granted, but device registration did not complete.");
        }
      }
      await refreshPushStatus();
    } catch (error) {
      console.error("[webpush] notifications toggle failed:", error);
    } finally {
      setPushBusy(false);
    }
  };

  const { data: serverNotifications = null, isError: notificationsFailed, refetch: refetchNotifications } = useQuery<NotificationItem[]>({
    queryKey: ["notifications", context?.user?.id],
    queryFn: async () => {
      const data = await ApiHelper.get("/notifications/my", "MessagingApi");
      return Array.isArray(data) ? (data as NotificationItem[]) : [];
    },
    enabled: loggedIn
  });

  const { data: conversationsData, isError: conversationsFailed } = useQuery<Conversation[]>({
    queryKey: ["conversations", myPersonId],
    queryFn: () => fetchConversations(myPersonId),
    enabled: loggedIn,
    staleTime: 0
  });
  const conversations = !loggedIn ? [] : conversationsData ?? (conversationsFailed ? [] : null);

  const notifications = React.useMemo<NotificationItem[] | null>(() => {
    if (!loggedIn) return [];
    if (serverNotifications == null) return null;
    return serverNotifications;
  }, [loggedIn, serverNotifications]);

  const handleClick = (n: NotificationItem) => {
    const href = deriveNotificationUrl(n);
    if (!href) return;
    if (/^https?:/.test(href)) {
      openExternal(href);
    } else {
      router.push(href);
    }
  };

  const queryKey = React.useMemo(() => ["notifications", context?.user?.id], [context?.user?.id]);

  const handleDelete = async (n: NotificationItem, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!n.id) return;
    const churchId = n.churchId || context?.userChurch?.church?.id;
    queryClient.setQueryData<NotificationItem[]>(queryKey, (prev) => (prev || []).filter((x) => x.id !== n.id));
    try {
      await ApiHelper.delete(`/notifications/${churchId}/${n.id}`, "MessagingApi");
    } catch (err) {
      console.error("Failed to delete notification", err);
      queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleClearAll = async () => {
    setClearAllOpen(false);
    if (!notifications || notifications.length === 0) return;
    queryClient.setQueryData<NotificationItem[]>(queryKey, []);
    try {
      await ApiHelper.delete("/notifications/my", "MessagingApi");
    } catch (err) {
      console.error("Failed to clear notifications", err);
      queryClient.invalidateQueries({ queryKey });
    }
  };

  const unreadNotifications = (notifications || []).filter((n) => n.isNew).length;
  const unreadMessages = (conversations || []).filter((c) => c.unread).length;

  const summary = [
    unreadMessages > 0 ? Locale.label("mobile.inbox.unreadMessages").replace("{}", String(unreadMessages)) : "",
    unreadNotifications > 0 ? Locale.label("mobile.inbox.newNotifications").replace("{}", String(unreadNotifications)) : ""
  ].filter(Boolean).join(" · ");

  if (!loggedIn) return <SignInPrompt title={Locale.label("mobile.inbox.signedOutTitle")} lede={Locale.label("mobile.inbox.signedOutBody")} />;

  const whenWords = {
    now: Locale.label("mobile.inbox.justNow"),
    minutes: { one: Locale.label("mobile.inbox.minutesAgoOne"), many: Locale.label("mobile.inbox.minutesAgoMany") },
    hours: { one: Locale.label("mobile.inbox.hoursAgoOne"), many: Locale.label("mobile.inbox.hoursAgoMany") },
    yesterday: Locale.label("mobile.inbox.yesterday")
  };
  const now = new Date();
  const { fresh, earlier } = splitNotifications(notifications);

  // Figma "Row": the gold dot of a new one (its place is kept on the others), the words, then what it is about and when.
  const notificationRow = (n: NotificationItem, idx: number) => {
    const href = deriveNotificationUrl(n);
    const kind = notificationKind(n.contentType);
    const line = notificationLine(kind ? Locale.label(KIND_KEYS[kind]) : "", notificationWhen(n.timeSent, whenWords, now, DateHelper.locale));
    const words = (
      <>
        <Box aria-hidden data-testid={n.isNew ? "notification-dot" : undefined} sx={{ width: 8, height: 8, flex: "none", borderRadius: "50%", bgcolor: n.isNew ? tc.gold : "transparent" }} />
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
          <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>
            {n.isNew && <Box component="span" sx={hiddenSx}>{Locale.label("mobile.inbox.new")}: </Box>}
            {n.message || ""}
          </Typography>
          {line && <Typography component="span" sx={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{line}</Typography>}
        </Box>
      </>
    );
    const wordsSx = { flex: 1, minWidth: 0, minHeight: 56, display: "flex", alignItems: "center", gap: "8px", pl: "12px", pr: "4px", py: "8px", boxSizing: "border-box", textAlign: "left", bgcolor: "transparent", border: 0, borderRadius: 0, font: "inherit", color: "inherit" } as const;
    return (
      <Box key={n.id || `n-${idx}`} data-testid="notification-row" data-unread={n.isNew ? "true" : "false"} sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
        {href
          ? <Box component="button" type="button" data-testid="notification-open" onClick={() => handleClick(n)} sx={{ ...wordsSx, ...pressSx, cursor: "pointer" }}>{words}</Box>
          : <Box sx={wordsSx}>{words}</Box>}
        <IconButton
          aria-label={Locale.label("mobile.inbox.removeNamed").replace("{}", n.message || "")}
          title={Locale.label("mobile.screens.deleteNotification")}
          data-testid={`notification-delete-${n.id || idx}`}
          onClick={(e) => handleDelete(n, e)}
          sx={{ color: tc.textSecondary, flex: "none", width: 44, height: 44, mr: "4px" }}
        >
          <DeleteOutlineIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Box>
    );
  };

  const pushCard = () => {
    if (diagnostics.permission === "unsupported") return null;
    if (diagnostics.serverPushDisabled) {
      return (
        <Box data-testid="notifications-push" sx={{ minHeight: 48, px: "12px", py: "12px", boxSizing: "border-box" }}>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.text }}>{Locale.label("mobile.screens.pushDisabledOnServer")}</Typography>
        </Box>
      );
    }
    const on = diagnostics.hasSubscription && (!diagnostics.serverRegistrationEnabled || diagnostics.hasConfirmedServerEnrollment);
    const blocked = diagnostics.permission === "denied";
    const pendingRegistration = diagnostics.permission === "granted" && (!diagnostics.hasSubscription || (diagnostics.serverRegistrationEnabled && !diagnostics.hasConfirmedServerEnrollment));
    const installRequired = WebPushHelper.requiresInstallForPush();
    const status = blocked
      ? Locale.label("mobile.screens.pushBlocked").replace("{}", WebPushHelper.getUnblockInstructions())
      : installRequired
        ? (diagnostics.statusReason || Locale.label("mobile.screens.pushInstallRequired"))
        : pendingRegistration
          ? (diagnostics.statusReason || Locale.label("mobile.screens.pushPendingRegistration"))
          : on
            ? Locale.label("mobile.screens.pushOn")
            : Locale.label("mobile.screens.pushOff");
    return (
      <Box data-testid="notifications-push" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 12px", minHeight: 56, px: "12px", py: "8px", boxSizing: "border-box" }}>
        <Box sx={{ flex: "1 1 160px", minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
          <Typography component="span" sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.inbox.alertsOnThisPhone")}</Typography>
          <Typography component="span" sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>{status}</Typography>
        </Box>
        {!blocked && (
          <Button variant="outlined" disabled={pushBusy} onClick={handleTogglePush} data-testid="notifications-push-toggle" sx={{ flex: "none", px: "16px" }}>
            {on ? Locale.label("mobile.screens.turnOff") : installRequired ? Locale.label("mobile.screenTitles.installApp") : pendingRegistration ? Locale.label("mobile.details.retry") : Locale.label("mobile.screens.turnOn")}
          </Button>
        )}
      </Box>
    );
  };

  return (
    <Box data-testid="notifications-screen" sx={screenSx}>
      <PageHead title={Locale.label("mobile.screenTitles.notifications")} lede={summary || undefined} sx={headSx} />

      {notifications === null && notificationsFailed && (
        <Box data-testid="notifications-load-error" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          <Notice tone="error">{Locale.label("mobile.inbox.loadError")}</Notice>
          <Button variant="outlined" data-testid="notifications-retry" onClick={() => refetchNotifications()}>{Locale.label("mobile.sermons.tryAgain")}</Button>
        </Box>
      )}
      {notifications === null && !notificationsFailed && (
        <Box data-testid="notifications-loading" sx={{ ...cardSx, p: "8px 12px" }}>{[0, 1, 2].map((k) => <Skeleton key={k} variant="text" height={44} />)}</Box>
      )}
      {notifications !== null && notifications.length === 0 && (
        <Box data-testid="notifications-empty" sx={{ ...cardSx, p: "16px" }}>
          <Typography component="h2" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.inbox.allCaughtUp")}</Typography>
          <QuietEmpty>{Locale.label("mobile.inbox.allCaughtUpBody")}</QuietEmpty>
        </Box>
      )}
      {fresh.length > 0 && (
        <ListSection title={Locale.label("mobile.inbox.new")} testId="notifications-new">
          <ListCard>{fresh.map(notificationRow)}</ListCard>
        </ListSection>
      )}
      {earlier.length > 0 && (
        <ListSection title={Locale.label("mobile.inbox.earlier")} testId="notifications-earlier">
          <ListCard>{earlier.map(notificationRow)}</ListCard>
        </ListSection>
      )}
      {notifications !== null && notifications.length > 0 && (
        <Box sx={{ ...onBackgroundVars, mt: "-8px" }}>
          <Button variant="text" color="error" data-testid="notifications-clear-all" onClick={() => setClearAllOpen(true)} sx={{ px: "12px", ml: "-12px", color: tc.error }}>
            {Locale.label("mobile.screens.clearAll")}
          </Button>
        </Box>
      )}

      <ListSection title={Locale.label("mobile.components.messages")} testId="notifications-messages">
        <ListCard>
          {conversations === null && <Box sx={{ p: "8px 12px" }}>{[0, 1].map((k) => <Skeleton key={k} variant="text" height={44} />)}</Box>}
          {conversations !== null && conversations.length === 0 && (
            <Box sx={{ minHeight: 48, px: "12px", py: "12px", boxSizing: "border-box" }}><QuietEmpty>{Locale.label("mobile.components.noMessages")}</QuietEmpty></Box>
          )}
          {conversations !== null && conversations.slice(0, TEASER_COUNT).map((c) => (
            <ListRow
              key={c.id}
              href={conversationHref(c)}
              data-testid="notifications-conversation"
              leading={<ConversationAvatar c={c} />}
              label={c.personName}
              line={c.preview ? <Box component="span" sx={{ display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.preview}</Box> : undefined}
              value={c.lastTime ? formatRelative(c.lastTime) : undefined}
              trailing={c.unread ? <Box aria-hidden sx={{ width: 8, height: 8, flex: "none", borderRadius: "50%", bgcolor: tc.gold }} /> : undefined}
              sx={{ minHeight: 56, "& > div > span:first-of-type": { fontWeight: 600 } }}
            />
          ))}
          <ListRow href="/mobile/messages" data-testid="notifications-all-messages" label={Locale.label("mobile.components.viewAllMessages")} value={unreadMessages > 0 ? Locale.label("mobile.inbox.unreadCount").replace("{}", String(unreadMessages)) : undefined} chevron />
        </ListCard>
      </ListSection>

      <ListSection title={Locale.label("mobile.inbox.settingsHeading")} testId="notifications-settings">
        <ListCard>
          {pushCard()}
          <ListRow href="/mobile/notificationPrefs" data-testid="notifications-settings-link" label={Locale.label("mobile.inbox.settings")} line={Locale.label("mobile.inbox.settingsBody")} chevron />
        </ListCard>
      </ListSection>

      <Dialog open={clearAllOpen} onClose={() => setClearAllOpen(false)}>
        <DialogTitle>{Locale.label("mobile.screens.clearAllTitle")}</DialogTitle>
        <DialogContent>
          <DialogContentText>{Locale.label("mobile.screens.clearAllBody")}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClearAllOpen(false)}>{Locale.label("common.cancel")}</Button>
          <Button color="error" onClick={handleClearAll} data-testid="confirm-clear-notifications">{Locale.label("mobile.screens.clearAll")}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
