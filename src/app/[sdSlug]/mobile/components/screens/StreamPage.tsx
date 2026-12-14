"use client";

// Flock & Fund: the Live service screen, built from the Figma design (live 94:221, coming up 94:305): the video on a
// rounded card, Live now and how long it has been on, the chat's last lines with Join the chat, and the church's other
// tabs as rows. Before a service: when it starts, on the gold card. With none planned: a way to earlier sermons.
// What it asks of the server and the chat is what the stock screen asked (scripts/fixtures/member-rest-stock-requests.json).
import React, { useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import UserContext from "@/context/UserContext";
import { Box, Button, Icon, Skeleton, Typography } from "@mui/material";
import { Locale, ConversationStore } from "@churchapps/apphelper";
import { DateHelper, type ConversationInterface, type MessageInterface } from "@churchapps/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { EnvironmentHelper } from "@/helpers/EnvironmentHelper";
import { ChatHelper } from "@/helpers/ChatHelper";
import { ChatConfigHelper } from "@/helpers/ChatConfigHelper";
import { StreamingServiceHelper } from "@/helpers/StreamingServiceHelper";
import { StreamChatManager } from "@/helpers/StreamChatManager";
import type { ChatStateInterface, StreamConfigInterface, StreamingServiceExtendedInterface, StreamingTabInterface } from "@/helpers";
import { VideoContainer } from "@/components/video/VideoContainer";
import { Chat } from "@/components/video/chat/Chat";
import { HostChat } from "@/components/video/chat/host";
import { mobileTheme } from "../mobileTheme";
import { BackVerb, PageHead, QuietEmpty, TextLink, useSliceView } from "../kit";
import { ListCard, ListRow, ListSection, Notice, RoundAvatar, cardSx, headSx, screenSx } from "../ListCard";
import { getInitials } from "../util";
import { startedWords } from "../../helpers/memberRest";

interface Props {
  config: ConfigurationInterface;
}

const tc = mobileTheme.colors;
const TAB_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

const tabUrl = (tab: StreamingTabInterface) => {
  let url = tab.url || "";
  if (tab.type === "page" && !url.startsWith("http") && !url.startsWith("/stream")) url = EnvironmentHelper.Common.ContentRoot + "/" + url;
  return /^https?:\/\//i.test(url) || url.startsWith("/stream") ? url : "";
};

const formatStart = (date: Date) => {
  const d = date.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" });
  const t = date.toLocaleTimeString(DateHelper.locale, { hour: "numeric", minute: "2-digit" });
  return `${d}, ${t}`;
};

const startsIn = (ms: number) => {
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.max(1, Math.floor((ms % 3600000) / 60000));
  if (days > 0) return Locale.label("mobile.stream.startsInDays").replace("{}", String(days)).replace("{}", String(hours));
  if (hours > 0) return Locale.label("mobile.stream.startsInHours").replace("{}", String(hours)).replace("{}", String(minutes));
  return Locale.label("mobile.stream.startsInMinutes").replace("{}", String(minutes));
};

const lineSx = { fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary } as const;

// The chat's last two lines, each with who wrote it; the whole chat opens in its own view.
const ChatTeaser = ({ conversationId }: { conversationId: string }) => {
  const [messages, setMessages] = useState<MessageInterface[]>([]);
  useEffect(() => ConversationStore.subscribe(conversationId, (conv: ConversationInterface) => setMessages(conv.messages ?? [])), [conversationId]);
  const recent = messages.filter((m) => m.messageType === "message" || !m.messageType).slice(-2);
  if (recent.length === 0) return <Box sx={{ minHeight: 48, p: "12px", boxSizing: "border-box" }}><QuietEmpty>{Locale.label("mobile.stream.noChatYet")}</QuietEmpty></Box>;
  return (
    <>
      {recent.map((m, i) => {
        const who = m.displayName || Locale.label("mobile.components.unknown");
        return <ListRow key={m.id ?? i} data-testid="stream-chat-line" leading={<RoundAvatar initials={getInitials(who)} size={36} />} label={who} line={m.content} />;
      })}
    </>
  );
};

export const StreamPage = ({ config }: Props) => {
  const keyName = config?.church?.subDomain;
  const [view, setView] = useSliceView();
  const [streamConfig, setStreamConfig] = useState<StreamConfigInterface | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [chatState, setChatState] = useState<ChatStateInterface | null>(null);
  // undefined until the service timer has looked once; null when nothing is planned.
  const [currentService, setCurrentService] = useState<StreamingServiceExtendedInterface | null | undefined>(undefined);
  const [chatReady, setChatReady] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const joinedServiceIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!keyName) return;
    setLoadFailed(false);
    StreamChatManager.initUser();
    setChatState({ ...ChatHelper.current });
    const stopTimer = StreamingServiceHelper.initTimer((cs) => { setCurrentService(cs); });
    const loadData = async () => {
      const response = await fetch(`${EnvironmentHelper.Common.ContentApi}/preview/data/${keyName}`);
      if (!response.ok) throw new Error("Stream config request failed: " + response.status);
      const result: StreamConfigInterface = await response.json();
      StreamingServiceHelper.updateServiceTimes(result);
      result.keyName = keyName;
      ChatConfigHelper.current = result;
      setStreamConfig(result);
      await StreamChatManager.initStream();
      setChatReady(true);
    };
    loadData().catch((error) => {
      console.error("Failed to load stream config:", error);
      setLoadFailed(true);
    });
    return () => {
      stopTimer();
      const main = ChatHelper.current.mainConversation;
      const host = ChatHelper.current.hostConversation;
      if (main) StreamChatManager.leaveRoom(main);
      if (host) StreamChatManager.leaveRoom(host);
      ChatHelper.current.mainConversation = null;
      ChatHelper.current.hostConversation = null;
      joinedServiceIdRef.current = null;
    };
  }, [keyName, attempt]);

  useEffect(() => {
    if (!(currentService && streamConfig && chatReady)) return;
    if (joinedServiceIdRef.current === currentService.id) return;
    joinedServiceIdRef.current = currentService.id || null;
    (async () => {
      await StreamChatManager.joinMainRoom(ChatConfigHelper.current.churchId || "", currentService);
      await StreamChatManager.checkHost(streamConfig, currentService.id || "");
      setChatState({ ...ChatHelper.current });
    })().catch((error) => console.error("Failed to join stream chat:", error));
  }, [currentService, chatReady, streamConfig]);

  const context = useContext(UserContext);
  useEffect(() => {
    if (!context?.user || !StreamChatManager.syncSignedInUser()) return;
    setChatState({ ...ChatHelper.current });
    // Rooms joined before the session loaded skipped host chat.
    if (streamConfig && currentService && joinedServiceIdRef.current === currentService.id && !ChatHelper.current.hostConversation) {
      StreamChatManager.checkHost(streamConfig, currentService.id || "")
        .then(() => setChatState({ ...ChatHelper.current }))
        .catch((error) => console.error("Failed to join host chat:", error));
    }
  }, [context?.user, context?.userChurch]);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(id);
  }, []);

  const start = currentService?.localStartTime;
  const end = currentService?.localEndTime;
  const isLive = !!(now && start && end && now >= start.getTime() && now <= end.getTime());
  const countdownMs = currentService?.localCountdownTime && now ? currentService.localCountdownTime.getTime() - now : null;
  // Same rule as the website player: the video frame appears an hour before the service.
  const showPlayer = !!currentService && (countdownMs === null || countdownMs <= 3600 * 1000);
  const serviceTitle = currentService?.label || currentService?.sermon?.title || "";
  const sermonTitle = currentService?.label && currentService?.sermon?.title && currentService.sermon.title !== currentService.label ? currentService.sermon.title : "";

  const tabs = streamConfig?.tabs || [];
  const user = chatState?.user ?? ChatHelper.current.user;
  const loading = !loadFailed && (!streamConfig || currentService === undefined);
  const nothingPlanned = !loadFailed && !!streamConfig && currentService === null;

  const head = <PageHead title={Locale.label("mobile.stream.title")} sx={headSx} />;

  const media = (
    <Box data-testid="stream-video" data-player={showPlayer ? "true" : "false"} sx={{
      position: "relative",
      aspectRatio: "16 / 9",
      borderRadius: "16px",
      overflow: "hidden",
      bgcolor: tc.primaryDeep,
      color: "#fff",
      "& #videoContainer": { position: "absolute", inset: 0 },
      "& #videoContainer iframe, & #noVideoContent": { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 },
      "& #noVideoContent h3, & #noVideoContent p": { color: "#fff", m: 0 },
      // "The current service has ended." is the only child; keep it off the rounded edge.
      "& #noVideoContent > h3:only-child": { p: "16px 18px", fontSize: 18, lineHeight: "24px" }
    }}>
      {showPlayer
        ? <VideoContainer overlayContent={false} currentService={currentService} embedded={true} />
        : (
          <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: "4px", p: "16px" }}>
            <Box component="span" data-testid="stream-starts-in" sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", opacity: 0.8 }}>
              {countdownMs !== null && countdownMs > 0 ? startsIn(countdownMs) : Locale.label("mobile.stream.offlineBody")}
            </Box>
            <Box component="span" sx={{ fontSize: 22, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", overflowWrap: "anywhere" }}>
              {serviceTitle || Locale.label("mobile.stream.offlineTitle")}
            </Box>
          </Box>
        )}
    </Box>
  );

  const renderFull = (tab: StreamingTabInterface) => {
    if (tab.type === "chat") {
      return chatState?.mainConversation
        ? <Chat conversation={chatState.mainConversation} user={user} visible={true} enableAttendance={true} embedded={true} />
        : <QuietEmpty>{Locale.label("mobile.stream.chatOpensLater")}</QuietEmpty>;
    }
    if (tab.type === "hostchat") {
      return chatState?.hostConversation
        ? <HostChat conversation={chatState.hostConversation} user={user} visible={true} />
        : <QuietEmpty>{Locale.label("mobile.stream.chatOpensLater")}</QuietEmpty>;
    }
    const src = tabUrl(tab);
    return src
      ? <Box component="iframe" src={src} title={tab.text} sandbox={TAB_SANDBOX} sx={{ display: "block", width: "100%", height: "70vh", border: 0, borderRadius: "12px" }} />
      : null;
  };

  const sliceIndex = view.startsWith("tab") ? parseInt(view.slice(3), 10) : -1;
  const sliceTab = sliceIndex >= 0 ? tabs[sliceIndex] : undefined;

  if (sliceTab) {
    return (
      <Box data-testid="stream-tab-view" sx={screenSx}>
        <Box>
          <BackVerb label={Locale.label("mobile.stream.backToService")} onClick={() => setView("")} />
          {head}
        </Box>
        {media}
        <ListSection title={sliceTab.text}>
          <Box sx={{
            ...cardSx,
            p: "12px",
            "& #chatReceive": { maxHeight: "55vh", overflowY: "auto", py: "4px" },
            "& #chatSend": { pt: "10px" },
            "& #attendanceCount": { display: "inline-block", mb: "8px", color: tc.link, fontSize: 13.5, textDecoration: "none" },
            "& #chatClosed": { pt: "10px", color: tc.textSecondary, fontSize: 14 }
          }}>
            {renderFull(sliceTab)}
          </Box>
        </ListSection>
      </Box>
    );
  }

  const chatTabs = tabs.map((t, i) => ({ t, i })).filter(({ t }) => t.type === "chat" || t.type === "hostchat");
  const otherTabs = tabs.map((t, i) => ({ t, i })).filter(({ t }) => t.type !== "chat" && t.type !== "hostchat" && tabUrl(t));
  const since = isLive && currentService?.localCountdownTime && now ? now - currentService.localCountdownTime.getTime() : null;
  const sinceWords = startedWords(since, {
    soon: Locale.label("mobile.stream.startsSoon"),
    now: Locale.label("mobile.stream.justStarted"),
    minutes: { one: Locale.label("mobile.stream.startedMinuteOne"), many: Locale.label("mobile.stream.startedMinutes") },
    hours: { one: Locale.label("mobile.stream.startedHourOne"), many: Locale.label("mobile.stream.startedHours") }
  });

  return (
    <Box data-testid="stream-screen" data-live={isLive ? "true" : "false"} sx={screenSx}>
      {head}

      {loading && (
        <Box data-testid="stream-loading" sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <Skeleton variant="rounded" sx={{ width: "100%", height: "auto", aspectRatio: "16 / 9", borderRadius: "16px" }} />
          <Skeleton variant="text" width="50%" height={28} />
        </Box>
      )}

      {loadFailed && (
        <Box data-testid="stream-load-error" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
          <Notice tone="error">{Locale.label("mobile.stream.loadError")}</Notice>
          <Button variant="outlined" data-testid="stream-retry" onClick={() => setAttempt((a) => a + 1)}>{Locale.label("mobile.sermons.tryAgain")}</Button>
        </Box>
      )}

      {nothingPlanned && (
        <Box data-testid="stream-none" sx={{ ...cardSx, p: "16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
          <Typography component="h2" sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text, m: 0 }}>{Locale.label("mobile.stream.noneTitle")}</Typography>
          <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary }}>{Locale.label("mobile.stream.noneBody")}</Typography>
          <Button variant="outlined" component={Link} href="/mobile/sermons" data-testid="stream-sermons">{Locale.label("mobile.stream.earlierSermons")}</Button>
        </Box>
      )}

      {currentService && (
        <>
          {media}
          {isLive && (
            <Box data-testid="stream-live-head" sx={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "4px", height: 20, px: "8px", borderRadius: "999px", bgcolor: tc.error, color: "#fff", fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase" }}>
                  <Box component="span" aria-hidden sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#fff" }} />
                  {Locale.label("mobile.stream.liveNow")}
                </Box>
                {sinceWords && <Typography component="span" sx={lineSx}>{sinceWords}</Typography>}
              </Box>
              {serviceTitle && <Typography component="h2" sx={{ fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: "-0.2px", color: tc.text, overflowWrap: "anywhere", m: 0 }}>{serviceTitle}</Typography>}
              {sermonTitle && <Typography sx={{ fontSize: 15, lineHeight: "22px", color: tc.textSecondary, overflowWrap: "anywhere" }}>{sermonTitle}</Typography>}
            </Box>
          )}
          {!isLive && currentService.localCountdownTime && countdownMs !== null && countdownMs > 0 && (
            <Box data-testid="stream-next" sx={{ bgcolor: tc.goldBg, borderRadius: "16px", p: "12px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <Typography sx={lineSx}>{Locale.label("mobile.stream.nextService")}</Typography>
              <Typography sx={{ fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text }}>{formatStart(currentService.localCountdownTime)}</Typography>
              <Typography sx={lineSx}>{Locale.label("mobile.stream.videoWhenStarts")}</Typography>
            </Box>
          )}
        </>
      )}

      {!loading && !loadFailed && !!currentService && chatTabs.map(({ t, i }) => {
        const conversation = t.type === "chat" ? chatState?.mainConversation : chatState?.hostConversation;
        return (
          <ListSection
            key={i}
            title={t.text}
            testId="stream-chat"
            action={conversation ? <TextLink onClick={() => setView(`tab${i}`)} data-testid="stream-open-chat" sx={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>{Locale.label("mobile.stream.openChat")}</TextLink> : undefined}
          >
            <ListCard>
              {conversation?.id
                ? (
                  <>
                    <ChatTeaser conversationId={conversation.id} />
                    <ListRow onClick={() => setView(`tab${i}`)} data-testid="stream-join-chat" label={<Box component="span" sx={{ color: tc.primary, fontWeight: 600 }}>{Locale.label("mobile.stream.joinChat")}</Box>} chevron />
                  </>
                )
                : <Box sx={{ minHeight: 48, p: "12px", boxSizing: "border-box" }}><QuietEmpty>{Locale.label("mobile.stream.chatOpensLater")}</QuietEmpty></Box>}
            </ListCard>
          </ListSection>
        );
      })}

      {!loading && !loadFailed && otherTabs.length > 0 && (
        <ListSection title={Locale.label("mobile.stream.more")} testId="stream-more">
          <ListCard>
            {otherTabs.map(({ t, i }) => (
              <ListRow
                key={i}
                onClick={() => setView(`tab${i}`)}
                data-testid="stream-tab-row"
                leading={t.icon ? <Icon sx={{ color: tc.textSecondary, fontSize: 22 }}>{t.icon}</Icon> : undefined}
                label={t.text}
                chevron
              />
            ))}
          </ListCard>
        </ListSection>
      )}
    </Box>
  );
};
