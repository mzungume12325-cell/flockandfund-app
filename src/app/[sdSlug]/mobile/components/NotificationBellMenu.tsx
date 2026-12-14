"use client";

// Flock & Fund: the bell's pop-up, built from the Figma design (bell pop-up 94:355): messages with who and the last line,
// then notifications with a gold dot on new ones, then See all notifications. It asks the server what the stock pop-up
// asked (scripts/fixtures/member-rest-stock-requests.json), and only while it is open.
import React from "react";
import { useRouter } from "next/navigation";
import { Avatar, Box, Button, Popover, Skeleton, Typography } from "@mui/material";
import { ApiHelper, Locale, PersonHelper } from "@churchapps/apphelper";
import { DateHelper } from "@churchapps/helpers";
import { useQuery } from "@tanstack/react-query";
import type { PersonInterface } from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { mobileTheme } from "./mobileTheme";
import { getInitials, formatRelative, deriveNotificationUrl } from "./util";
import { useRealtimeNotifications } from "../hooks/useRealtimeNotifications";
import { openExternal } from "../helpers/dashboardLinks";
import { QuietEmpty } from "./kit";
import { ListRow, pressSx } from "./ListCard";
import { notificationKind, notificationLine, notificationWhen, type NoticeKind } from "../helpers/memberSermons";

interface Props {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
}

export interface Conversation {
  id: string;
  pmId?: string;
  personId: string;
  conversationId?: string;
  personName: string;
  personPhoto?: string;
  preview: string;
  lastTime?: string;
  unread: boolean;
}

// A /privateMessages row as JSON: the pair's thread with its newest message (dates arrive as strings).
export interface PrivateMessageListRow {
  id?: string;
  pmId?: string;
  privateMessageId?: string;
  privateMessage?: { id?: string };
  fromPersonId?: string;
  toPersonId?: string;
  notifyPersonId?: string;
  conversationId?: string;
  lastMessageTime?: string;
  conversation?: { id?: string; dateCreated?: string; messages?: { content?: string }[] };
}

export interface NotificationItem {
  id?: string;
  churchId?: string;
  title?: string;
  message?: string;
  timeSent?: string | Date;
  isNew?: boolean;
  link?: string;
  contentType?: string;
  contentId?: string;
  triggeredByPersonId?: string;
}

// Same shape as MessagesPage: all three share the ["conversations", personId] cache entry.
export const fetchConversations = async (myPersonId?: string): Promise<Conversation[]> => {
  const pmData: PrivateMessageListRow[] = await ApiHelper.get("/privateMessages", "MessagingApi");
  if (!Array.isArray(pmData) || pmData.length === 0) return [];

  const rows = pmData.map((pm) => {
    const otherId = myPersonId && pm.fromPersonId === myPersonId ? pm.toPersonId : pm.fromPersonId;
    return { pm, otherId };
  });

  const otherIds = Array.from(new Set(rows.map((r) => r.otherId).filter(Boolean)));
  let peopleById: Record<string, PersonInterface> = {};
  if (otherIds.length > 0) {
    const people: PersonInterface[] = await ApiHelper.get(`/people/basic?ids=${otherIds.join(",")}`, "MembershipApi");
    if (Array.isArray(people)) {
      peopleById = people.reduce((acc, p) => {
        if (p.id) acc[p.id] = p;
        return acc;
      }, {} as Record<string, PersonInterface>);
    }
  }

  const seen = new Set<string>();
  const result: Conversation[] = [];
  rows.forEach(({ pm, otherId }) => {
    const pmId = pm.pmId || pm.privateMessageId || pm.privateMessage?.id || pm.id;
    const conversationId = pm.conversationId || pm.conversation?.id || (pm.pmId ? pm.id : undefined);
    const id = conversationId || pmId;
    if (!id || !otherId) return;
    if (seen.has(id)) return;
    seen.add(id);
    const person = peopleById[otherId];
    let photo = "";
    if (person) {
      try {
        photo = PersonHelper.getPhotoUrl(person) || "";
      } catch {
        photo = person.photo || "";
      }
    }
    result.push({
      id,
      pmId,
      personId: otherId,
      conversationId,
      personName: person?.name?.display || Locale.label("mobile.components.unknown"),
      personPhoto: photo,
      preview: (pm.conversation?.messages?.[0]?.content || "").replace(/<[^>]+>/g, ""),
      lastTime: pm.lastMessageTime || pm.conversation?.dateCreated,
      unread: !!myPersonId && pm.notifyPersonId === myPersonId
    });
  });
  return result;
};

export const conversationHref = (c: Conversation) => {
  const path = `/mobile/messages/${c.personId}`;
  return c.conversationId ? `${path}?conversationId=${encodeURIComponent(c.conversationId)}` : path;
};

export const ConversationAvatar = ({ c }: { c: Conversation }) => (
  <Avatar src={c.personPhoto || undefined} alt={c.personName} sx={{ width: 36, height: 36, flex: "none", bgcolor: mobileTheme.colors.chip, color: mobileTheme.colors.onChip, fontSize: 13, fontWeight: 600 }}>
    {getInitials(c.personName)}
  </Avatar>
);

/** The word for what a notification is about ("Group", "Event"), shared with the Notifications screen. */
export const KIND_KEYS: Record<Exclude<NoticeKind, "">, string> = {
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

const PREVIEW_COUNT = 3;
const hiddenSx = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" } as const;

export const NotificationBellMenu = ({ anchorEl, open, onClose }: Props) => {
  const tc = mobileTheme.colors;
  const router = useRouter();
  const userContext = React.useContext(UserContext);
  const { counts, refresh } = useRealtimeNotifications(userContext ?? null);
  const loggedIn = !!userContext?.user?.firstName;
  const myPersonId = userContext?.person?.id;

  React.useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  const { data: conversationsData, isError: conversationsFailed } = useQuery<Conversation[]>({
    queryKey: ["conversations", myPersonId],
    queryFn: () => fetchConversations(myPersonId),
    enabled: loggedIn && open
  });

  const { data: notificationsData, isError: notificationsFailed } = useQuery<NotificationItem[]>({
    queryKey: ["notifications", userContext?.user?.id],
    queryFn: async () => {
      const data = await ApiHelper.get("/notifications/my", "MessagingApi");
      return Array.isArray(data) ? (data as NotificationItem[]) : [];
    },
    enabled: loggedIn && open
  });

  const conversations = conversationsData ?? (conversationsFailed ? [] : null);
  const notifications = notificationsData ?? (notificationsFailed ? [] : null);

  const go = (path: string) => {
    onClose();
    router.push(path);
  };

  const handleNotificationClick = (n: NotificationItem) => {
    const href = deriveNotificationUrl(n);
    if (!href) return;
    if (/^https?:/.test(href)) { onClose(); openExternal(href); } else go(href);
  };

  const whenWords = {
    now: Locale.label("mobile.inbox.justNow"),
    minutes: { one: Locale.label("mobile.inbox.minutesAgoOne"), many: Locale.label("mobile.inbox.minutesAgoMany") },
    hours: { one: Locale.label("mobile.inbox.hoursAgoOne"), many: Locale.label("mobile.inbox.hoursAgoMany") },
    yesterday: Locale.label("mobile.inbox.yesterday")
  };
  const now = new Date();

  const skeletons = <Box sx={{ px: "12px", pb: "8px" }}>{[0, 1].map((k) => <Skeleton key={k} variant="text" height={40} />)}</Box>;
  const heading = (label: string, n: number, testId: string, action?: React.ReactNode) => (
    <Box data-testid={testId} sx={{ display: "flex", alignItems: "center", gap: "8px", minHeight: 44, pl: "16px", pr: "4px", pt: "4px", boxSizing: "border-box" }}>
      <Typography component="h2" sx={{ flex: 1, minWidth: 0, m: 0, fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.textSecondary }}>
        {n > 0 ? `${label} · ${Locale.label("mobile.inbox.newCount").replace("{}", String(n))}` : label}
      </Typography>
      {action}
    </Box>
  );
  const dot = (on?: boolean) => <Box aria-hidden sx={{ width: 8, height: 8, flex: "none", borderRadius: "50%", bgcolor: on ? tc.gold : "transparent" }} />;
  const newMessageButton = (
    <Button variant="text" onClick={() => go("/mobile/messages/new")} data-testid="bell-new-message" sx={{ minHeight: 44, px: "12px", fontSize: 14, fontWeight: 600, color: tc.primary }}>{Locale.label("mobile.components.newMessage")}</Button>
  );
  const listSx = { display: "flex", flexDirection: "column", "&& > * + *": { borderTop: `1px solid ${tc.border}` } } as const;

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
      slotProps={{
        paper: {
          "data-testid": "bell-popup",
          sx: {
            width: 358,
            maxWidth: "calc(100vw - 32px)",
            mt: "6px",
            bgcolor: tc.surface,
            backgroundImage: "none",
            border: `1px solid ${tc.border}`,
            borderRadius: "16px",
            boxShadow: mobileTheme.shadows.md,
            overflow: "hidden"
          }
        } as object
      }}
    >
      <Box sx={{ maxHeight: "min(480px, calc(100vh - 180px))", overflowY: "auto" }}>
        <Box component="section" data-testid="bell-messages">
          {heading(Locale.label("mobile.components.messages"), counts.pmCount, "bell-messages-head", newMessageButton)}
          {conversations === null && skeletons}
          {conversations !== null && conversations.length === 0 && <Box sx={{ px: "16px", pb: "12px" }}><QuietEmpty>{Locale.label("mobile.components.noMessages")}</QuietEmpty></Box>}
          {conversations !== null && conversations.length > 0 && (
            <Box sx={listSx}>
              {conversations.slice(0, PREVIEW_COUNT).map((c) => (
                <ListRow
                  key={c.id}
                  onClick={() => go(conversationHref(c))}
                  data-testid="bell-conversation"
                  leading={<ConversationAvatar c={c} />}
                  label={c.personName}
                  line={c.preview ? <Box component="span" sx={{ display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.preview}</Box> : undefined}
                  value={c.lastTime ? formatRelative(c.lastTime) : undefined}
                  trailing={c.unread ? dot(true) : undefined}
                  sx={{ pl: "16px", "& > div > span:first-of-type": { fontWeight: 600 } }}
                />
              ))}
            </Box>
          )}
        </Box>
        <Box component="section" data-testid="bell-notifications" sx={{ borderTop: `1px solid ${tc.border}` }}>
          {heading(Locale.label("mobile.components.notifications"), counts.notificationCount, "bell-notifications-head")}
          {notifications === null && skeletons}
          {notifications !== null && notifications.length === 0 && <Box sx={{ px: "16px", pb: "12px" }}><QuietEmpty>{Locale.label("mobile.components.noNotifications")}</QuietEmpty></Box>}
          {notifications !== null && notifications.length > 0 && (
            <Box sx={listSx}>
              {notifications.slice(0, PREVIEW_COUNT).map((n, idx) => {
                const href = deriveNotificationUrl(n);
                const kind = notificationKind(n.contentType);
                const line = notificationLine(kind ? Locale.label(KIND_KEYS[kind]) : "", notificationWhen(n.timeSent, whenWords, now, DateHelper.locale));
                return (
                  <ListRow
                    key={n.id || `n-${idx}`}
                    onClick={href ? () => handleNotificationClick(n) : undefined}
                    data-testid="bell-notification"
                    data-unread={n.isNew ? "true" : "false"}
                    leading={dot(n.isNew)}
                    label={<>{n.isNew && <Box component="span" sx={hiddenSx}>{Locale.label("mobile.inbox.new")}: </Box>}{n.message || ""}</>}
                    line={line || undefined}
                    sx={{ pl: "16px" }}
                  />
                );
              })}
            </Box>
          )}
        </Box>
      </Box>
      <Box component="button" type="button" onClick={() => go("/mobile/notifications")} data-testid="bell-see-all" sx={{ ...pressSx, display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 48, border: 0, borderTop: `1px solid ${tc.border}`, bgcolor: "transparent", font: "inherit", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.primary, cursor: "pointer" }}>
        {Locale.label("mobile.inbox.seeAllNotifications")}
      </Box>
    </Popover>
  );
};
