"use client";

import React from "react";
import Link from "next/link";
import { Box, Button, CircularProgress, Dialog, IconButton, InputBase, Menu, MenuItem, Typography } from "@mui/material";
import AddReactionOutlinedIcon from "@mui/icons-material/AddReactionOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import BlockIcon from "@mui/icons-material/Block";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { ApiHelper, DateHelper, Locale, PersonHelper, SocketHelper, SubscriptionManager, UserHelper } from "@churchapps/apphelper";
import { SubscriptionToggle, SUBSCRIPTION_MESSAGE_TYPE } from "@churchapps/apphelper";
import type { MessageInterface, PersonInterface } from "@churchapps/helpers";
import { mobileTheme } from "../mobileTheme";
import { Eyebrow, PersonAvatar, QuietEmpty, Sheet, TextLink } from "../kit";
import { enterSends, formatMessageTime } from "../util";
import { chatRows, dayLabel, peopleCount, sortPeople, timeLabel } from "../../helpers/memberGroups";
import { GroupMuteSwitch } from "./GroupMuteSwitch";
import { useFormattingShortcuts } from "../FormattingPopup";
import { MarkdownMessage } from "../MarkdownMessage";
import { BlockSheet, ReportSheet, type ReportTarget } from "./ReportBlockSheets";
import { blockLabel, canReportMessage, refusedForWords, withoutBlocked } from "../../helpers/memberModeration";

export type ChatSubTab = "discussions" | "announcements" | "notes";

type ContentType = "group" | "groupAnnouncement" | "groupNote";

interface MessageReaction {
  emoji: string;
  count: number;
  mine: boolean;
}

interface Message {
  id?: string;
  personId?: string;
  content?: string;
  messageType?: string;
  timeSent?: string | Date;
  timeUpdated?: string | Date;
  reactions?: MessageReaction[];
}

const REACTION_EMOJIS = ["👍", "❤️", "😂", "🎉", "🙏", "😮"];

interface Conversation {
  id?: string;
  contentType?: string;
  contentId?: string;
  title?: string;
  messages?: Message[];
}

// Someone in the group, for the details screen. The group page has these loaded already.
export interface ChatPerson {
  id: string;
  name: string;
  photo?: string;
  leader?: boolean;
  href?: string;
}

interface Props {
  open: boolean;
  groupId: string;
  groupName?: string;
  isLeader?: boolean;
  // The people in the group, when the group page could load them (a group may keep its list private).
  people?: ChatPerson[] | null;
  // Per-group feed toggles set by staff in B1Admin; the Api enforces them on post.
  discussionsEnabled?: boolean;
  announcementsEnabled?: boolean;
  initialSubTab?: ChatSubTab;
  onClose: () => void;
}

export const GroupChatModal = ({
  open,
  groupId,
  groupName,
  isLeader = false,
  discussionsEnabled = true,
  announcementsEnabled = true,
  initialSubTab = "discussions",
  people: groupPeople = null,
  onClose
}: Props) => {
  const tc = mobileTheme.colors;
  const [requestedTab, setSubTab] = React.useState<ChatSubTab>(initialSubTab);
  // A disabled feed can never be the active one, whatever the caller or a stale deep link asked for.
  // Leader notes are their own private feed (ChurchAppsSupport#1199): never mixed with the chat tabs.
  const subTab: ChatSubTab =
    requestedTab === "notes" ? (isLeader ? "notes" : "discussions")
      : requestedTab === "discussions" && !discussionsEnabled ? "announcements"
        : requestedTab === "announcements" && !announcementsEnabled ? "discussions"
          : requestedTab;
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const { onKeyDown: onFormatKeyDown, popup: formattingPopup } = useFormattingShortcuts(composerRef, draft, setDraft);
  const [sending, setSending] = React.useState(false);
  // Two quick taps, or Enter and a tap, must still send one message.
  const sendingRef = React.useRef(false);
  const [showDetails, setShowDetails] = React.useState(false);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [people, setPeople] = React.useState<Record<string, PersonInterface>>({});
  const [hasAnnouncements, setHasAnnouncements] = React.useState(false);
  const [latestAnnouncement, setLatestAnnouncement] = React.useState<Message | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = React.useState<{ el: HTMLElement; message: Message } | null>(null);
  const [reactAnchor, setReactAnchor] = React.useState<{ el: HTMLElement; message: Message } | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<Message | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [loadedType, setLoadedType] = React.useState<string | null>(null);
  // Report and Block (App Review guideline 1.2; Figma 112:245): people I blocked, and the sheet that is open.
  const [blocked, setBlocked] = React.useState<Set<string>>(() => new Set());
  const [reportTarget, setReportTarget] = React.useState<ReportTarget | null>(null);
  const [blockTarget, setBlockTarget] = React.useState<{ personId: string; name?: string } | null>(null);
  const loadSeqRef = React.useRef(0);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  // isMine flips only the caller's own highlight; inbound echoes don't change status.
  const applyReaction = React.useCallback((messageId: string, emoji: string, added: boolean, isMine: boolean) => {
    setConversations((prev) => prev.map((c) => ({
      ...c,
      messages: (c.messages || []).map((m) => {
        if (m.id !== messageId) return m;
        const reactions = [...(m.reactions || [])];
        const i = reactions.findIndex((r) => r.emoji === emoji);
        if (added) {
          if (i >= 0) reactions[i] = { ...reactions[i], count: reactions[i].count + 1, mine: isMine ? true : reactions[i].mine };
          else reactions.push({ emoji, count: 1, mine: isMine });
        } else if (i >= 0) {
          const nc = reactions[i].count - 1;
          if (nc <= 0) reactions.splice(i, 1);
          else reactions[i] = { ...reactions[i], count: nc, mine: isMine ? false : reactions[i].mine };
        }
        return { ...m, reactions };
      })
    })));
  }, []);

  const currentContentType: ContentType = subTab === "notes" ? "groupNote" : subTab === "announcements" ? "groupAnnouncement" : "group";
  const canPost = subTab === "discussions" || isLeader;

  React.useEffect(() => {
    if (open) setSubTab(initialSubTab);
    else setShowDetails(false);
  }, [open, initialSubTab]);

  const loadAnnouncementsPreflight = React.useCallback(async () => {
    if (!groupId || !open) return;
    try {
      const data: Conversation[] = await ApiHelper.get(
        `/conversations/messages/groupAnnouncement/${groupId}?page=1&limit=1`,
        "MessagingApi"
      );
      const latest = (Array.isArray(data) ? data : [])
        .flatMap((c) => c.messages || [])
        .filter((m) => m.messageType !== SUBSCRIPTION_MESSAGE_TYPE)[0] || null;
      setLatestAnnouncement(latest);
      setHasAnnouncements(isLeader || !!latest);
      if (latest?.personId) {
        try {
          const p: PersonInterface[] = await ApiHelper.get(`/people/basic?ids=${latest.personId}`, "MembershipApi");
          if (Array.isArray(p) && p[0]?.id) setPeople((prev) => ({ ...prev, [p[0].id!]: p[0] }));
        } catch { /* name falls back to blank */ }
      }
    } catch {
      setLatestAnnouncement(null);
      setHasAnnouncements(isLeader);
    }
  }, [groupId, isLeader, open]);

  const loadConversations = React.useCallback(async () => {
    if (!groupId) return;
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const data: Conversation[] = await ApiHelper.get(
        `/conversations/messages/${currentContentType}/${groupId}?page=1&limit=50`,
        "MessagingApi"
      );
      if (seq !== loadSeqRef.current) return;
      const list = Array.isArray(data) ? data : [];
      setConversations(list);
      setLoadedType(currentContentType);
      setLoadFailed(false);

      const ids = new Set<string>();
      list.forEach((c) =>
        (c.messages || []).forEach((m) => m.personId && ids.add(m.personId)));
      const arr = Array.from(ids);
      if (arr.length > 0) {
        try {
          const p: PersonInterface[] = await ApiHelper.get(
            `/people/basic?ids=${arr.join(",")}`,
            "MembershipApi"
          );
          if (Array.isArray(p)) {
            const map: Record<string, PersonInterface> = {};
            p.forEach((x) => {
              if (x.id) map[x.id] = x;
            });
            setPeople((prev) => ({ ...prev, ...map }));
          }
        } catch {

        }
      }
    } catch {
      if (seq !== loadSeqRef.current) return;
      setConversations([]);
      setLoadedType(null);
      setLoadFailed(true);
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [groupId, currentContentType]);

  React.useEffect(() => {
    if (open) loadConversations();
  }, [open, subTab, loadConversations]);

  React.useEffect(() => {
    if (open) loadAnnouncementsPreflight();
  }, [open, loadAnnouncementsPreflight]);

  // The server already leaves out blocked people's messages; this list also catches one that arrives live.
  React.useEffect(() => {
    if (!open) return;
    ApiHelper.get("/blocks", "MessagingApi")
      .then((rows: { personId?: string }[]) => setBlocked(new Set((Array.isArray(rows) ? rows : []).map((r) => r.personId).filter(Boolean) as string[])))
      .catch(() => { /* no list: the server still filters */ });
  }, [open]);

  // Real-time: join the conversation room (after first load) and refresh on inbound events.
  React.useEffect(() => {
    if (!open) return;
    const churchId = UserHelper.currentUserChurch?.church?.id;
    const personId = UserHelper.person?.id;
    const conversationId = conversations[0]?.id;
    if (!conversationId || !churchId) return;

    SubscriptionManager.joinRoom(conversationId, churchId, personId).catch(() => { /* ignore */ });

    const handlerId = `GroupChatModal-${conversationId}`;
    SocketHelper.addHandler("message", handlerId + "-msg", () => { loadConversations(); });
    SocketHelper.addHandler("deleteMessage", handlerId + "-del", () => { loadConversations(); });
    // Own reactions are applied optimistically from the POST response; ignore the self-echo.
    SocketHelper.addHandler("reaction", "GroupChatModal-Reaction", (data: { messageId?: string; personId?: string; emoji: string; added?: boolean } | null) => {
      if (!data?.messageId || data.personId === UserHelper.person?.id) return;
      applyReaction(data.messageId, data.emoji, !!data.added, false);
    });

    return () => {
      SocketHelper.removeHandler(handlerId + "-msg");
      SocketHelper.removeHandler(handlerId + "-del");
      SocketHelper.removeHandler("GroupChatModal-Reaction");
      SubscriptionManager.leaveRoom(conversationId, churchId).catch(() => { /* ignore */ });
    };
  }, [open, conversations[0]?.id, loadConversations, applyReaction]);

  const allMessages = React.useMemo(() => {
    const flat: Message[] = [];
    conversations.forEach((c) =>
      (c.messages || []).forEach((m) => flat.push(m)));
    flat.sort((a, b) => {
      const ta = a.timeSent ? new Date(a.timeSent).getTime() : 0;
      const tb = b.timeSent ? new Date(b.timeSent).getTime() : 0;
      return ta - tb;
    });
    return flat;
  }, [conversations]);

  // Subscription marker rows are internal signals for NotificationHelper, not user-facing.
  const messages = React.useMemo(
    () => withoutBlocked(allMessages.filter((m) => m.messageType !== SUBSCRIPTION_MESSAGE_TYPE), blocked),
    [allMessages, blocked]
  );

  const conversationId = conversations[0]?.id;

  React.useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length, loading]);

  const myPersonId = UserHelper.person?.id;

  const handleSend = async () => {
    const text = draft.trim();
    if (!text) return;
    if (!canPost || loadedType !== currentContentType) return;
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setActionError(null);
    try {

      if (editingId) {
        await ApiHelper.post(
          `/messages`,
          [
            {
              id: editingId,
              conversationId: conversations[0]?.id,
              content: text,
              personId: myPersonId
            }
          ],
          "MessagingApi"
        );
        setDraft("");
        setEditingId(null);
        await loadConversations();
        return;
      }

      let conversationId = conversations[0]?.id;
      if (!conversationId) {
        const convPayload = {
          groupId,
          allowAnonymousPosts: false,
          contentType: currentContentType,
          contentId: groupId,
          title: Locale.label("mobile.group.groupChatTitle")
            .replace("{}", groupName || Locale.label("mobile.components.group"))
            .replace("{}", currentContentType === "groupNote" ? Locale.label("mobile.group.leaderNotes") : currentContentType === "groupAnnouncement" ? Locale.label("mobile.group.announcements") : Locale.label("mobile.group.chat")),
          visibility: "hidden"
        };
        const result: Conversation[] = await ApiHelper.post(
          "/conversations",
          [convPayload],
          "MessagingApi"
        );
        conversationId = result?.[0]?.id;
      }
      if (!conversationId) return;
      await ApiHelper.post(
        `/messages`,
        [
          {
            conversationId,
            content: text,
            personId: myPersonId
          }
        ],
        "MessagingApi"
      );
      setDraft("");
      await loadConversations();
    } catch (err) {
      setActionError(refusedForWords(err) ? Locale.label("mobile.moderation.refusedWords") : Locale.label("mobile.groups.sendFailed"));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleStartEdit = (m: Message) => {
    setEditingId(m.id || null);
    setDraft(m.content || "");
    setMenuAnchor(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setDraft("");
  };

  const handleRequestDelete = (m: Message) => {
    setConfirmDelete(m);
    setMenuAnchor(null);
  };

  const handleConfirmDelete = async () => {
    const m = confirmDelete;
    setConfirmDelete(null);
    if (!m?.id) return;
    try {
      await ApiHelper.delete("/messages/" + m.id, "MessagingApi");
      if (editingId === m.id) {
        setEditingId(null);
        setDraft("");
      }
      await loadConversations();
    } catch {
      setActionError(Locale.label("mobile.groups.deleteFailed"));
    }
  };

  const handleToggleReaction = async (m: Message, emoji: string) => {
    setReactAnchor(null);
    if (!m.id) return;
    try {
      const res: { added?: boolean } = await ApiHelper.post(`/messages/${m.id}/reactions`, { emoji }, "MessagingApi");
      applyReaction(m.id, emoji, !!res?.added, true);
    } catch {
      /* ignore */
    }
  };

  // Image links show as images under the text; other URLs stay inline and autolink, as in private messages.
  const renderMessageContent = (content: string) => {
    const imageRegex = /https?:\/\/\S+\.(jpg|jpeg|png|gif|webp|svg)(\?\S*)?/gi;
    const imageMatches = content.match(imageRegex);
    const textWithoutImages = content.replace(imageRegex, "").trim();

    return (
      <>
        {textWithoutImages && <MarkdownMessage text={textWithoutImages} sx={{ fontSize: 15, lineHeight: "22px" }} />}
        {imageMatches?.map((url, i) => (
          <Box key={i} component="img" src={url} alt="" sx={{ maxWidth: "100%", borderRadius: "8px", mt: textWithoutImages || i > 0 ? 0.5 : 0, display: "block" }} />
        ))}
      </>
    );
  };

  const nameOf = (personId?: string) => (personId && people[personId]?.name?.display) || "";

  const handleReport = (m: Message) => {
    setMenuAnchor(null);
    if (!m.id || !m.personId) return;
    setReportTarget({ messageId: m.id, personId: m.personId, name: nameOf(m.personId), content: m.content, when: timeLabel(m.timeSent, DateHelper.locale) });
  };

  const handleBlock = (personId?: string) => {
    setMenuAnchor(null);
    setReportTarget(null);
    if (personId) setBlockTarget({ personId, name: nameOf(personId) });
  };

  const handleBlocked = (personId: string) => {
    setBlocked((prev) => new Set(prev).add(personId));
    setBlockTarget(null);
    loadConversations();
  };

  const smallButtonSx = { width: 44, height: 44, m: "-10px", color: tc.textSecondary } as const;
  const roundSx = { display: "block", flex: "none", borderRadius: "50%", overflow: "hidden", textDecoration: "none", color: "inherit", "& > div": { borderRadius: "50%" } } as const;
  const [now] = React.useState(() => new Date());
  // The format row under the box leaves when the box loses focus, which moves the messages mid-tap. Keep the focus where it is.
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  const renderMessages = () => (
    <Box data-testid="group-chat-messages" sx={{ display: "flex", flexDirection: "column", gap: "14px", py: "16px" }}>
      {chatRows(messages, myPersonId).map((row) => {
        if (row.kind === "day") {
          return (
            <Box key={row.key} data-testid="group-chat-day" sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <Box sx={{ flex: 1, height: "1px", bgcolor: tc.border }} />
              <Typography component="span" sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, flex: "none" }}>
                {dayLabel(row.date, now, { today: Locale.label("mobile.groups.today"), yesterday: Locale.label("mobile.yesterday") }, DateHelper.locale)}
              </Typography>
              <Box sx={{ flex: 1, height: "1px", bgcolor: tc.border }} />
            </Box>
          );
        }
        const m = row.message;
        const isMine = row.mine;
        const showName = row.showName;
        const p = m.personId ? people[m.personId] : undefined;
        const name = nameOf(m.personId);
        const profileHref = m.personId ? `/mobile/community/${m.personId}` : undefined;
        const sentAt = timeLabel(m.timeSent, DateHelper.locale);
        const photo = p ? (() => { try { return PersonHelper.getPhotoUrl(p); } catch { return ""; } })() : "";
        const showActions = !!m.id && (isMine || isLeader || canReportMessage(m, myPersonId));
        const reactions = (m.reactions || []).filter((r) => r.count > 0);
        return (
          <Box key={row.key} data-testid={isMine ? "group-chat-mine" : "group-chat-theirs"} sx={{ display: "flex", gap: "8px", alignItems: "flex-start", justifyContent: isMine ? "flex-end" : "flex-start" }}>
            {!isMine && (
              <Box sx={{ width: 36, flex: "none" }}>
                {showName && (profileHref
                  ? <Box component={Link} href={profileHref} aria-label={name || undefined} data-testid="group-chat-sender-avatar" sx={{ ...roundSx, overflow: "visible", position: "relative", "&::after": { content: "\"\"", position: "absolute", inset: "-4px" } }}><PersonAvatar name={name} src={photo || undefined} size={36} /></Box>
                  : <Box sx={roundSx}><PersonAvatar name={name} src={photo || undefined} size={36} /></Box>)}
              </Box>
            )}
            <Box sx={{ maxWidth: isMine ? "82%" : "calc(100% - 60px)", minWidth: 0, display: "flex", flexDirection: "column", gap: "4px", alignItems: isMine ? "flex-end" : "flex-start" }}>
              {showName && (
                <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>
                  {name && profileHref
                    ? <Box component={Link} href={profileHref} data-testid="group-chat-sender-name" sx={{ display: "inline-block", py: "13px", my: "-13px", minWidth: 44, color: "inherit", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>{name}</Box>
                    : name}
                  {name && sentAt ? " · " : ""}
                  {sentAt}
                </Typography>
              )}
              <Box
                data-testid="group-chat-bubble"
                sx={{
                  px: "14px",
                  py: "10px",
                  maxWidth: "100%",
                  boxSizing: "border-box",
                  borderRadius: isMine ? "18px 18px 4px 18px" : "4px 18px 18px 18px",
                  bgcolor: isMine ? tc.primary : tc.surface,
                  color: isMine ? tc.onPrimary : tc.text,
                  border: `1px solid ${isMine ? "transparent" : tc.border}`
                }}
              >
                {renderMessageContent(m.content || "")}
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minHeight: 24, flexDirection: isMine ? "row-reverse" : "row" }}>
                {reactions.map((r) => (
                  <Box
                    key={r.emoji}
                    component="button"
                    type="button"
                    aria-pressed={r.mine}
                    onMouseDown={keepFocus}
                    onClick={() => handleToggleReaction(m, r.emoji)}
                    data-testid={`reaction-chip-${r.emoji}`}
                    sx={{
                      position: "relative",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      height: 24,
                      px: "9px",
                      borderRadius: 999,
                      cursor: "pointer",
                      font: "inherit",
                      fontSize: 13,
                      fontWeight: 500,
                      border: `1px solid ${r.mine ? tc.goldText : "transparent"}`,
                      bgcolor: tc.goldBg,
                      color: tc.goldText,
                      // The chip stays small; the finger gets 44px.
                      "&::after": { content: "\"\"", position: "absolute", left: -1, right: -1, top: -11, bottom: -11, minWidth: 44 }
                    }}
                  >
                    <span>{r.emoji}</span>
                    <span>{r.count}</span>
                  </Box>
                ))}
                {m.id && (
                  <IconButton aria-label={Locale.label("mobile.group.addReaction")} onMouseDown={keepFocus} onClick={(e) => setReactAnchor({ el: e.currentTarget, message: m })} data-testid={`react-add-${m.id}`} sx={smallButtonSx}>
                    <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                )}
                {showActions && (
                  <IconButton aria-label={Locale.label("mobile.group.messageActions")} onMouseDown={keepFocus} onClick={(e) => setMenuAnchor({ el: e.currentTarget, message: m })} data-testid={`message-actions-${m.id}`} sx={smallButtonSx}>
                    <MoreVertIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                )}
                {(isMine || !showName) && sentAt && <Typography data-testid="message-time" sx={{ fontSize: 12, lineHeight: "16px", color: tc.textSecondary }}>{sentAt}</Typography>}
              </Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );

  const showAnnouncementsFeed = announcementsEnabled && (isLeader || hasAnnouncements);
  const feedLabel = subTab === "notes" ? Locale.label("mobile.group.leaderNotes") : subTab === "announcements" ? Locale.label("mobile.group.announcements") : Locale.label("mobile.group.chat");
  const column = { width: "100%", maxWidth: 760, mx: "auto", px: "16px", boxSizing: "border-box" } as const;
  const shownName = groupName || Locale.label("mobile.group.groupChat");
  const everyone = React.useMemo(() => sortPeople(groupPeople || []), [groupPeople]);
  const countWords = { one: Locale.label("mobile.groups.personCountOne"), many: Locale.label("mobile.groups.peopleCount") };
  const countLine = everyone.length > 0 ? peopleCount(everyone.length, countWords) : "";

  const renderStrip = () => {
    if (subTab === "discussions" && showAnnouncementsFeed) {
      return (
        <Box sx={{ ...column, py: "12px" }} data-testid="group-chat-announcement">
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", mb: "2px" }}>
            <Eyebrow component="p">{Locale.label("mobile.group.announcement")}</Eyebrow>
            <TextLink onClick={() => setSubTab("announcements")}>{Locale.label("mobile.group.allAnnouncements")}</TextLink>
          </Box>
          {latestAnnouncement ? (
            <>
              <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 500, color: tc.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{latestAnnouncement.content}</Typography>
              <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary }}>{[nameOf(latestAnnouncement.personId), formatMessageTime(latestAnnouncement.timeSent)].filter(Boolean).join(" · ")}</Typography>
            </>
          ) : <QuietEmpty>{Locale.label("mobile.group.noAnnouncementsYet")}</QuietEmpty>}
        </Box>
      );
    }
    if (subTab === "announcements" && discussionsEnabled) {
      return (
        <Box sx={{ ...column, py: "10px" }}>
          <TextLink onClick={() => setSubTab("discussions")}><ArrowBackIcon sx={{ fontSize: 18 }} />{Locale.label("mobile.group.backToChat")}</TextLink>
        </Box>
      );
    }
    return null;
  };

  const strip = renderStrip();
  const titleId = React.useId();
  const headSx = { fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: tc.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 } as const;
  const subSx = { fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
  const labelSx = { fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.textSecondary, m: 0 } as const;
  const cardSx = { bgcolor: tc.surface, border: `1px solid ${tc.border}`, borderRadius: "16px", overflow: "hidden" } as const;

  // Who is here and my own notifications for this group. The server keeps one chat per group, so there is
  // no conversation name to show or change, and nothing to hide.
  const renderDetails = () => (
    <Box sx={{ flex: 1, overflow: "auto" }} data-testid="group-chat-details">
      <Box sx={{ ...column, py: "16px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <Typography component="h2" sx={labelSx}>{Locale.label("mobile.groups.forYou")}</Typography>
        <Box sx={{ ...cardSx, px: "16px", py: "4px" }}>
          <GroupMuteSwitch groupId={groupId} />
        </Box>
        {everyone.length > 0 && (
          <>
            <Typography component="h2" sx={labelSx} data-testid="group-chat-people-count">{Locale.label("mobile.groups.peopleHeading").replace("{}", String(everyone.length))}</Typography>
            <Box sx={cardSx}>
              {everyone.map((person, i) => {
                const body = (
                  <>
                    <Box sx={roundSx}><PersonAvatar name={person.name} src={person.photo || undefined} size={40} /></Box>
                    <Typography component="span" sx={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "22px", color: tc.text, overflowWrap: "anywhere" }}>{person.name}</Typography>
                    {person.leader && (
                      <Box component="span" sx={{ flex: "none", px: "10px", py: "3px", borderRadius: 999, bgcolor: tc.goldBg, color: tc.goldText, fontSize: 13, lineHeight: "18px", fontWeight: 500 }}>{Locale.label("mobile.details.leader")}</Box>
                    )}
                  </>
                );
                const sx = { display: "flex", alignItems: "center", gap: "12px", px: "16px", py: "10px", minHeight: 60, boxSizing: "border-box", textDecoration: "none", color: "inherit", borderTop: i ? `1px solid ${tc.border}` : 0, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: -2 } } as const;
                return person.href
                  ? <Box key={person.id} component={Link} href={person.href} data-testid="group-chat-person" sx={sx}>{body}</Box>
                  : <Box key={person.id} data-testid="group-chat-person" sx={sx}>{body}</Box>;
              })}
            </Box>
          </>
        )}
      </Box>
    </Box>
  );

  const backLabel = showDetails ? Locale.label("mobile.group.backToChat") : Locale.label("mobile.group.backTo").replace("{}", groupName || Locale.label("mobile.components.group"));
  const canSend = !sending && !!draft.trim();
  // Another feed is on its way in: do not show the last one under this heading.
  const stale = loadedType !== currentContentType;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen
      aria-labelledby={titleId}
      PaperProps={{ sx: { outline: "none", bgcolor: tc.background, backgroundImage: "none", display: "flex", flexDirection: "column", overflow: "hidden" } }}
    >
      <Box sx={{ bgcolor: tc.background, borderBottom: `1px solid ${tc.border}`, pt: mobileTheme.safe.top }}>
        <Box sx={{ ...column, px: "6px", display: "flex", alignItems: "center", gap: "2px", minHeight: 62 }}>
          <IconButton onClick={showDetails ? () => setShowDetails(false) : onClose} aria-label={backLabel} data-testid="group-chat-back" sx={{ color: tc.text, width: 44, height: 44 }}>
            <ArrowBackIcon />
          </IconButton>
          {showDetails ? (
            <Box sx={{ flex: 1, minWidth: 0, py: "8px" }}>
              <Typography id={titleId} component="h1" sx={headSx}>{Locale.label("mobile.groups.details")}</Typography>
              <Typography sx={subSx}>{shownName}</Typography>
            </Box>
          ) : (
            <Box
              component="button"
              type="button"
              onClick={() => setShowDetails(true)}
              aria-label={Locale.label("mobile.groups.openDetails").replace("{}", shownName)}
              data-testid="group-chat-title"
              sx={{ flex: 1, minWidth: 0, minHeight: 46, py: "8px", px: 0, textAlign: "left", background: "none", border: 0, font: "inherit", color: "inherit", cursor: "pointer", borderRadius: "8px", transition: "opacity 140ms ease", "&:active": { opacity: 0.6 }, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: "4px", minWidth: 0 }}>
                <Typography id={titleId} component="h1" sx={headSx}>{shownName}</Typography>
                <ExpandMoreIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: tc.textSecondary }} />
              </Box>
              <Typography sx={subSx}>
                <span data-testid="group-chat-feed-label">{feedLabel}</span>
                {countLine ? ` · ${countLine}` : ""}
              </Typography>
            </Box>
          )}
          {!showDetails && (
            <Box sx={{ flex: "none", "& .MuiIconButton-root": { width: 44, height: 44 } }}>
              <SubscriptionToggle conversationId={conversationId} messages={allMessages as MessageInterface[]} personId={myPersonId} />
            </Box>
          )}
        </Box>
      </Box>
      {showDetails ? renderDetails() : (
        <>
          {strip && <Box sx={{ bgcolor: tc.surface, borderBottom: `1px solid ${tc.border}` }}>{strip}</Box>}
          <Box ref={scrollRef} sx={{ flex: 1, overflow: "auto" }}>
            <Box sx={{ ...column, minHeight: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
              {loading && (stale || messages.length === 0) && (
                <Box sx={{ display: "flex", justifyContent: "center", py: "32px" }}>
                  <CircularProgress size={28} sx={{ color: tc.primary }} />
                </Box>
              )}
              {!loading && loadFailed && (
                <Box role="alert" data-testid="group-chat-load-failed" sx={{ py: "32px", textAlign: "center" }}>
                  <Typography sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.groups.loadFailed")}</Typography>
                  <Box sx={{ mt: "12px" }}><Button variant="outlined" onClick={() => loadConversations()} data-testid="group-chat-retry">{Locale.label("mobile.groups.tryAgain")}</Button></Box>
                </Box>
              )}
              {!loading && !loadFailed && !stale && messages.length === 0 && (
                <Box data-testid="group-chat-empty" sx={{ py: "32px", textAlign: "center" }}>
                  <Typography sx={{ fontFamily: mobileTheme.fonts.serif, fontSize: 22, lineHeight: "28px", fontWeight: 600, color: tc.text }}>
                    {subTab === "notes" ? Locale.label("mobile.group.noNotesYet") : subTab === "announcements" ? Locale.label("mobile.group.noAnnouncementsYet") : Locale.label("mobile.group.startTheConversation")}
                  </Typography>
                  <QuietEmpty sx={{ mt: "4px" }}>
                    {subTab === "notes" ? Locale.label("mobile.group.notesPrivate")
                      : subTab === "announcements"
                        ? isLeader ? Locale.label("mobile.group.postAnnouncementBelow") : Locale.label("mobile.group.leadersCanPost")
                        : Locale.label("mobile.group.beFirstToShare")}
                  </QuietEmpty>
                </Box>
              )}
              {!stale && messages.length > 0 && renderMessages()}
            </Box>
          </Box>
          <Box sx={{ bgcolor: tc.surface, borderTop: `1px solid ${tc.border}`, pb: mobileTheme.safe.bottom }}>
            {actionError && (
              <Box sx={{ ...column, pt: "10px" }}>
                <Typography role="alert" data-testid="group-chat-error" sx={{ px: "12px", py: "8px", borderRadius: "10px", bgcolor: tc.errorBg, color: tc.error, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>{actionError}</Typography>
              </Box>
            )}
            {editingId && (
              <Box sx={{ ...column, pt: "8px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary, fontWeight: 600 }}>{Locale.label("mobile.group.editingMessage")}</Typography>
                <TextLink onClick={handleCancelEdit}>{Locale.label("mobile.group.cancel")}</TextLink>
              </Box>
            )}
            {canPost ? (
              <Box sx={{ ...column, px: "12px", py: "10px", display: "flex", alignItems: "flex-end", gap: "6px" }}>
                {/* The format row sits under the box, not beside it. */}
                <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
                  <InputBase
                    fullWidth
                    placeholder={subTab === "notes" ? Locale.label("mobile.group.addNote") : subTab === "announcements" ? Locale.label("mobile.group.postAnnouncement") : Locale.label("mobile.groups.messageTheGroup")}
                    value={draft}
                    onChange={(e) => { setDraft(e.target.value); }}
                    inputRef={composerRef}
                    onKeyDown={(e) => {
                      onFormatKeyDown(e as React.KeyboardEvent<HTMLTextAreaElement>);
                      if (e.key === "Enter" && !e.shiftKey && enterSends()) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    multiline
                    maxRows={4}
                    inputProps={{ enterKeyHint: "enter", "aria-label": subTab === "discussions" ? Locale.label("mobile.groups.messageTheGroup") : feedLabel, "data-testid": "group-chat-input" }}
                    sx={{
                      minHeight: 44,
                      px: "16px",
                      py: "10px",
                      boxSizing: "border-box",
                      borderRadius: "22px",
                      bgcolor: tc.background,
                      border: `1px solid ${tc.border}`,
                      // 16px keeps iPhones from zooming the page when the box is tapped.
                      fontSize: 16,
                      lineHeight: "22px",
                      color: tc.text,
                      "&.Mui-focused": { borderColor: tc.primary, boxShadow: `0 0 0 1px ${tc.primary}` },
                      "& textarea::placeholder": { color: tc.textSecondary, opacity: 1 }
                    }}
                  />
                  {formattingPopup}
                </Box>
                {/* Keep focus in the box so the format row under it does not vanish and move Send mid-tap. */}
                <Box
                  component="button"
                  type="button"
                  onMouseDown={(e: React.MouseEvent) => e.preventDefault()}
                  onClick={handleSend}
                  disabled={!canSend}
                  aria-label={Locale.label("mobile.details.send")}
                  data-testid="group-chat-send"
                  sx={{ width: 44, height: 44, flex: "none", p: 0, border: 0, borderRadius: "50%", bgcolor: tc.primary, color: tc.onPrimary, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "transform 140ms ease, opacity 140ms ease", "&:active": { transform: "scale(0.94)" }, "&:disabled": { opacity: 0.4, cursor: "default" }, "&:focus-visible": { outline: `2px solid ${tc.primary}`, outlineOffset: 2 } }}
                >
                  {sending ? <CircularProgress size={20} sx={{ color: "inherit" }} /> : <ArrowUpwardIcon sx={{ fontSize: 22 }} />}
                </Box>
              </Box>
            ) : (
              <Box sx={{ ...column, py: "14px" }}>
                <QuietEmpty sx={{ textAlign: "center", fontSize: 14 }}>{Locale.label("mobile.group.onlyLeadersPost", "Only group leaders can post announcements.")}</QuietEmpty>
              </Box>
            )}
          </Box>
        </>
      )}
      <Menu
        anchorEl={menuAnchor?.el || null}
        open={!!menuAnchor}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {menuAnchor && canReportMessage(menuAnchor.message, myPersonId) && (
          <MenuItem onClick={() => menuAnchor && handleReport(menuAnchor.message)} data-testid="message-report">
            <FlagOutlinedIcon sx={{ fontSize: 18, mr: 1, color: tc.textSecondary }} />
            {Locale.label("mobile.moderation.reportMessage")}
          </MenuItem>
        )}
        {menuAnchor && canReportMessage(menuAnchor.message, myPersonId) && (
          <MenuItem onClick={() => handleBlock(menuAnchor?.message.personId)} data-testid="message-block" sx={{ color: tc.error }}>
            <BlockIcon sx={{ fontSize: 18, mr: 1, color: tc.error }} />
            {blockLabel(nameOf(menuAnchor.message.personId), Locale.label("mobile.moderation.blockName"), Locale.label("mobile.moderation.block"))}
          </MenuItem>
        )}
        {menuAnchor?.message.personId === myPersonId && (
          <MenuItem onClick={() => menuAnchor && handleStartEdit(menuAnchor.message)}>
            <EditOutlinedIcon sx={{ fontSize: 18, mr: 1, color: tc.textSecondary }} />
            {Locale.label("mobile.group.edit")}
          </MenuItem>
        )}
        {(menuAnchor?.message.personId === myPersonId || isLeader) && (
          <MenuItem onClick={() => menuAnchor && handleRequestDelete(menuAnchor.message)}>
            <DeleteOutlineIcon sx={{ fontSize: 18, mr: 1, color: tc.textSecondary }} />
            {Locale.label("mobile.group.delete")}
          </MenuItem>
        )}
      </Menu>
      <Menu
        anchorEl={reactAnchor?.el || null}
        open={!!reactAnchor}
        onClose={() => setReactAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        transformOrigin={{ vertical: "bottom", horizontal: "center" }}
        MenuListProps={{ sx: { display: "flex", flexDirection: "row", py: 0.5, px: 0.5 } }}
      >
        {REACTION_EMOJIS.map((emoji) => (
          <MenuItem
            key={emoji}
            onClick={() => reactAnchor && handleToggleReaction(reactAnchor.message, emoji)}
            data-testid={`react-emoji-${emoji}`}
            sx={{ minWidth: 0, px: 1, fontSize: 22, borderRadius: "8px" }}
          >
            {emoji}
          </MenuItem>
        ))}
      </Menu>
      <Sheet
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title={Locale.label("mobile.group.confirmDeleteTitle")}
        maxWidth="xs"
        actions={(
          <>
            <Button variant="outlined" onClick={() => setConfirmDelete(null)}>{Locale.label("mobile.group.cancel")}</Button>
            <Button variant="contained" color="error" onClick={handleConfirmDelete} autoFocus>{Locale.label("mobile.group.delete")}</Button>
          </>
        )}
      >
        <Typography sx={{ color: tc.textSecondary }}>{Locale.label("mobile.group.confirmDeleteMessage")}</Typography>
      </Sheet>
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onBlock={(t) => handleBlock(t.personId)} />
      <BlockSheet target={blockTarget} onClose={() => setBlockTarget(null)} onBlocked={handleBlocked} />
    </Dialog>
  );
};

export default GroupChatModal;
