"use client";

// Flock & Fund: the member Check in screen, built from the Figma design (check in 55:221, list row 52:13).
// Pick the service, tick who is here and where each one goes, check in, then show the code.
// What it asks the server and what it sends are the stock screen's, unchanged. Wording helpers: helpers/memberMe.ts.
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, CircularProgress, Skeleton, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import { QRCodeSVG } from "qrcode.react";
import { ApiHelper, ArrayHelper, Locale } from "@churchapps/apphelper";
import type {
  CampusInterface,
  GroupInterface,
  GroupServiceTimeInterface,
  PersonInterface,
  ServiceInterface,
  ServiceTimeInterface,
  VisitInterface,
  VisitSessionInterface
} from "@churchapps/helpers";
import UserContext from "@/context/UserContext";
import { CheckinHelper, PersonHelper } from "@/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { mobileTheme } from "../mobileTheme";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { PageHead, QuietEmpty, Sheet, StatusBadge, TextLink } from "../kit";
import { ListCard, ListRow, ListSection, Notice, cardSx, headSx, pressSx, screenSx } from "../ListCard";
import { checkinName, dotLine, placementLine } from "../../helpers/memberMe";

interface Props {
  config: ConfigurationInterface;
}

type Step = "services" | "household" | "groups" | "complete";

type VisitWithCode = VisitInterface & { securityCode?: string };

interface GroupCategory {
  key: number;
  name: string;
  items: GroupInterface[];
}

interface ChosenService { name: string; campus: string }

const tc = mobileTheme.colors;
const bigButtonSx = { minHeight: 52, fontSize: 15, lineHeight: "22px", fontWeight: 600 } as const;

// The Api answers a blocked check-in with 409 and a JSON body; ApiHelper rethrows that body as the message.
interface CheckinGateResponse {
  error?: string;
  groups?: { groupName?: string }[];
}

const checkinErrorLabel = (e: unknown) => {
  try {
    const body: CheckinGateResponse | null = JSON.parse((e as Error | undefined)?.message || "");
    const reason = body?.error;
    if (reason === "notOpen") return Locale.label("mobile.screens.checkinNotOpen");
    if (reason === "capacity") return Locale.label("mobile.screens.checkinFull");
    if (reason === "ratio") {
      const room = body?.groups?.[0]?.groupName || Locale.label("mobile.screens.checkinRatioRoom");
      return Locale.label("mobile.screens.checkinRatio").replace("{}", room);
    }
  } catch { /* not a gate response */ }
  return Locale.label("mobile.details.checkConnection");
};

const sessionGroupName = (vs: VisitSessionInterface) => {
  const st: ServiceTimeInterface | null = ArrayHelper.getOne(CheckinHelper.serviceTimes || [], "id", vs.session?.serviceTimeId || "");
  const group: GroupInterface = ArrayHelper.getOne((st?.groups || []).filter((g) => g != null), "id", vs.session?.groupId || "");
  return { group: group?.name || Locale.label("mobile.screens.none"), time: st?.name || "" };
};

// The tick box of the design: filled in the brand colour once someone has a place to go.
const Tick = ({ on }: { on: boolean }) => (
  <Box component="span" aria-hidden data-on={on ? "true" : "false"} sx={{ width: 26, height: 26, flex: "none", borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", border: on ? 0 : `1px solid ${tc.control}`, bgcolor: on ? tc.primary : tc.surface, color: tc.onPrimary, transition: "background-color 160ms ease" }}>
    {on && <CheckIcon sx={{ fontSize: 18 }} />}
  </Box>
);

const ServicesStep = ({ onSelected }: { onSelected: (service: ChosenService) => void }) => {
  const [selectingId, setSelectingId] = useState<string>("");
  const [error, setError] = useState("");
  const [notOpen, setNotOpen] = useState<string | null>(null);
  const busy = useRef(false);

  const { data: services = [], isLoading, isError, refetch } = useQuery<ServiceInterface[]>({
    queryKey: ["/services", "AttendanceApi"],
    queryFn: async () => {
      const data = await ApiHelper.get("/services", "AttendanceApi");
      return Array.isArray(data) ? data : [];
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  // Campuses are mastered in the membership module; resolve the campus name by id.
  const { data: campuses = [] } = useQuery<CampusInterface[]>({
    queryKey: ["/campuses", "MembershipApi"],
    queryFn: async () => {
      const data = await ApiHelper.get("/campuses", "MembershipApi");
      return Array.isArray(data) ? data : [];
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000
  });

  const campusOf = (service: ServiceInterface) => campuses.find((c) => c.id === service.campusId)?.name || "";

  const selectService = async (service: ServiceInterface) => {
    // A second tap while the first service is still loading would load two services on top of each other.
    if (busy.current) return;
    busy.current = true;
    const serviceId = service.id!;
    setSelectingId(serviceId);
    setError("");
    setNotOpen(null);
    let allClosed = false;
    try {
      const householdId = PersonHelper.person?.householdId;
      await Promise.all([
        ApiHelper.get("/servicetimes?serviceId=" + serviceId, "AttendanceApi").then(
          (times: ServiceTimeInterface[]) => {
            CheckinHelper.serviceId = serviceId;
            CheckinHelper.serviceTimes = times || [];
            allClosed = CheckinHelper.serviceTimes.length > 0 && CheckinHelper.serviceTimes.every(CheckinHelper.isClosed);
          }
        ),
        ApiHelper.get("/groupservicetimes", "AttendanceApi").then(
          (gst: GroupServiceTimeInterface[]) => {
            CheckinHelper.groupServiceTimes = gst;
          }
        ),
        ApiHelper.get("/groups", "MembershipApi").then((groups: GroupInterface[]) => {
          CheckinHelper.groups = groups;
        }),
        // Fall back to the current person alone when no household is linked, so the
        // request doesn't become "/people/household/null" and 404 the screen.
        householdId
          ? ApiHelper.get("/people/household/" + householdId, "MembershipApi").then(
            (members: PersonInterface[]) => {
              // Inactive members stay (they may be returning); deceased never show.
              CheckinHelper.householdMembers = (members || []).filter((m) => m.membershipStatus !== "Deceased");
            }
          )
          : Promise.resolve().then(() => {
            CheckinHelper.householdMembers = PersonHelper.person ? [PersonHelper.person] : [];
          })
      ]);
      if (allClosed) {
        const opens = CheckinHelper.opensLabel(CheckinHelper.serviceTimes);
        setNotOpen(opens ? Locale.label("mobile.screens.checkinOpensAt").replace("{}", opens) : Locale.label("mobile.screens.checkinNotOpen"));
        return;
      }

      const peopleIds: number[] = ArrayHelper.getUniqueValues(
        CheckinHelper.householdMembers,
        "id"
      );
      const url =
        "/visits/checkin?serviceId=" +
        CheckinHelper.serviceId +
        "&peopleIds=" +
        encodeURIComponent(peopleIds.join(",")) +
        "&include=visitSessions";
      CheckinHelper.existingVisits = await ApiHelper.get(url, "AttendanceApi");
      CheckinHelper.pendingVisits = [...CheckinHelper.existingVisits];

      CheckinHelper.serviceTimes.forEach((st) => {
        st.groups = [];
        ArrayHelper.getAll(CheckinHelper.groupServiceTimes, "serviceTimeId", st.id).forEach(
          (gst: GroupServiceTimeInterface) => {
            const g: GroupInterface = ArrayHelper.getOne(
              CheckinHelper.groups,
              "id",
              gst.groupId
            );
            // A link to an archived or deleted group finds nothing; skip it rather than leave a null slot.
            if (g) st.groups?.push(g);
          }
        );
      });

      onSelected({ name: service.name || "", campus: campusOf(service) });
    } catch {
      setError(Locale.label("mobile.details.checkConnection"));
    } finally {
      busy.current = false;
      setSelectingId("");
    }
  };

  return (
    <>
      <PageHead title={Locale.label("mobile.checkin.title")} lede={Locale.label("mobile.screens.chooseServiceSubtitle")} sx={headSx} />
      {error && <Notice tone="error" testId="checkin-error">{error}</Notice>}
      {notOpen && <Notice tone="info" testId="checkin-not-open">{notOpen}</Notice>}

      {isLoading ? (
        <ListCard data-testid="checkin-loading">
          {[0, 1].map((k) => <Box key={k} sx={{ p: "12px", minHeight: 56, boxSizing: "border-box" }}><Skeleton variant="text" width="55%" /><Skeleton variant="text" width="30%" /></Box>)}
        </ListCard>
      ) : isError ? (
        <Box sx={{ ...cardSx, p: "16px" }}><LoadErrorAlert onRetry={() => refetch()} /></Box>
      ) : services.length === 0 ? (
        <Box data-testid="checkin-no-services" sx={{ ...cardSx, p: "16px" }}>
          <Typography sx={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, color: tc.text }}>{Locale.label("mobile.checkin.noServicesTitle")}</Typography>
          <QuietEmpty>{Locale.label("mobile.screens.noServicesMessage")}</QuietEmpty>
        </Box>
      ) : (
        <ListSection title={Locale.label("mobile.checkin.services")}>
          <ListCard>
            {services.map((service) => (
              <ListRow
                key={service.id}
                onClick={() => selectService(service)}
                data-testid={`select-service-${service.id}-button`}
                label={service.name}
                line={campusOf(service) || undefined}
                sx={{ minHeight: 56, "& > div > span:first-of-type": { fontWeight: 600 } }}
                trailing={selectingId === service.id ? <CircularProgress size={20} sx={{ flex: "none", mr: "4px" }} /> : undefined}
                chevron={selectingId !== service.id}
              />
            ))}
          </ListCard>
        </ListSection>
      )}
    </>
  );
};

const GroupsStep = ({
  member,
  time,
  onSelected,
  onBack
}: {
  member: PersonInterface;
  time: ServiceTimeInterface;
  onSelected: (group: GroupInterface | null) => void;
  onBack: () => void;
}) => {
  const tree = useMemo(() => {
    let category = "";
    const gt: GroupCategory[] = [];
    const sorted = time?.groups
      ?.filter((g) => g != null)
      .sort((a, b) => ((a?.categoryName || "") > (b?.categoryName || "") ? 1 : -1));
    sorted?.forEach((g) => {
      if (g.categoryName !== category) {
        gt.push({ key: gt.length, name: g.categoryName || "", items: [] });
      }
      gt[gt.length - 1].items.push(g);
      category = g.categoryName || "";
    });
    return gt;
  }, [time]);

  // The place this person already has for this service time carries a tick.
  const visit = CheckinHelper.getVisitByPersonId(CheckinHelper.pendingVisits, member.id || "");
  const current = (visit?.visitSessions || []).find((vs) => vs.session?.serviceTimeId === time.id)?.session?.groupId || "";

  return (
    <Box data-testid="checkin-groups" sx={{ display: "contents" }}>
      <PageHead
        title={Locale.label("mobile.screens.chooseGroupFor").replace("{}", member.name?.display || "")}
        lede={time?.name ? Locale.label("mobile.screens.serviceLabel").replace("{}", time.name) : undefined}
        sx={headSx}
      />
      {tree.length === 0 && <Box sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.screens.noGroupsMessage")}</QuietEmpty></Box>}

      {tree.map((cat) => (
        <ListSection key={cat.key} title={cat.name || Locale.label("mobile.screens.generalGroups")}>
          <ListCard>
            {cat.items.map((g) => (
              <ListRow
                key={g.id}
                onClick={() => onSelected(g)}
                data-testid={`checkin-group-${g.id}`}
                aria-pressed={current === g.id}
                label={g.name}
                trailing={current === g.id ? <CheckIcon aria-hidden sx={{ flex: "none", fontSize: 20, color: tc.primary, mr: "4px" }} /> : undefined}
                chevron={current !== g.id}
              />
            ))}
          </ListCard>
        </ListSection>
      ))}

      <ListCard>
        <ListRow onClick={() => onSelected(null)} data-testid="checkin-none-button" label={Locale.label("mobile.screens.noGroup")} line={Locale.label("mobile.checkin.noGroupHint")} />
      </ListCard>
      <Box><TextLink onClick={onBack} data-testid="checkin-groups-back" sx={{ minWidth: 44 }}>{Locale.label("mobile.components.back")}</TextLink></Box>
    </Box>
  );
};

const HouseholdStep = ({
  service,
  onShowGroups,
  onComplete,
  onBack
}: {
  service: ChosenService | null;
  onShowGroups: (member: PersonInterface, time: ServiceTimeInterface) => void;
  onComplete: (securityCode?: string) => void;
  onBack: () => void;
}) => {
  const [selectedMember, setSelectedMember] = useState<PersonInterface | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [error, setError] = useState("");
  const [duplicateNames, setDuplicateNames] = useState<string[]>([]);
  // The button is disabled a beat after the tap; this stops a second tap that lands inside that beat.
  const sending = useRef(false);

  const isCheckedIn = (personId: string): boolean => {
    const visit = CheckinHelper.getVisitByPersonId(CheckinHelper.existingVisits, personId);
    return CheckinHelper.isVisitToday(visit);
  };

  const selectServiceTime = (member: PersonInterface, st: ServiceTimeInterface) => {
    CheckinHelper.selectedServiceTime = st;
    onShowGroups(member, st);
  };

  const allTimes = CheckinHelper.serviceTimes || [];
  const openTimes = allTimes.filter((st) => !CheckinHelper.isClosed(st));
  const multipleTimes = allTimes.length > 1;

  const renderServiceTime = (member: PersonInterface, st: ServiceTimeInterface, visitSessions: VisitSessionInterface[]) => {
    const stSessions = ArrayHelper.getAll(visitSessions, "session.serviceTimeId", st.id);
    let selectedGroupName = Locale.label("mobile.screens.noGroupSelected");
    let hasSelection = false;
    if (stSessions.length > 0) {
      const groupId = stSessions[0].session?.groupId || "";
      const validGroups = (st.groups || []).filter((g) => g != null);
      const group: GroupInterface = ArrayHelper.getOne(validGroups, "id", groupId);
      selectedGroupName = group?.name || Locale.label("mobile.screens.none");
      hasSelection = true;
    }

    if (CheckinHelper.isClosed(st)) {
      const opens = CheckinHelper.opensLabel([st]);
      return (
        <ListRow
          key={st.id}
          label={st.name}
          line={opens ? Locale.label("mobile.screens.checkinClosedOpens").replace("{}", opens) : Locale.label("mobile.screens.checkinClosed")}
          sx={{ px: 0 }}
          data-testid={`service-time-closed-${st.id}`}
        />
      );
    }

    return (
      <ListRow
        key={st.id}
        label={st.name}
        line={selectedGroupName}
        sx={{ px: 0 }}
        trailing={
          <TextLink onClick={() => selectServiceTime(member, st)} data-testid={`service-time-${st.id}`} sx={{ flex: "none", minWidth: 44, justifyContent: "flex-end" }}>
            {hasSelection ? Locale.label("mobile.screens.change") : Locale.label("mobile.checkin.choose")}
          </TextLink>
        }
      />
    );
  };

  const renderMember = (member: PersonInterface) => {
    const isExpanded = selectedMember?.id === member.id;
    const visit = ArrayHelper.getOne(CheckinHelper.pendingVisits, "personId", member.id);
    const visitSessions: VisitSessionInterface[] = visit?.visitSessions || [];
    const selected = visitSessions.length > 0;
    const where = placementLine(visitSessions.map(sessionGroupName), multipleTimes);
    // One service time and nowhere chosen yet: the tap goes straight to the places to choose from.
    const straightToGroups = !selected && allTimes.length === 1 && openTimes.length === 1;

    return (
      <Box key={member.id} data-testid="checkin-person" data-selected={selected ? "true" : "false"} sx={{ ...cardSx, borderColor: selected ? tc.primary : tc.border, overflow: "hidden", transition: "border-color 160ms ease" }}>
        <Box
          component="button"
          type="button"
          onClick={() => (straightToGroups ? selectServiceTime(member, openTimes[0]) : setSelectedMember(isExpanded ? null : member))}
          data-testid={`select-member-${member.id}`}
          aria-expanded={straightToGroups ? undefined : isExpanded}
          sx={{ ...pressSx, display: "flex", alignItems: "center", gap: "8px", width: "100%", minHeight: 66, p: "12px", boxSizing: "border-box", bgcolor: "transparent", border: 0, font: "inherit", textAlign: "left", cursor: "pointer", color: "inherit" }}
        >
          <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
            <Typography component="span" sx={{ display: "block", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: tc.text, overflowWrap: "anywhere" }}>
              {checkinName(member, Locale.label("mobile.checkin.nameWithAge"))}
            </Typography>
            <Typography component="span" data-testid="checkin-person-where" sx={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.textSecondary, overflowWrap: "anywhere" }}>
              {selected ? where : Locale.label("mobile.checkin.chooseWhere")}
            </Typography>
          </Box>
          {isCheckedIn(member.id!) && <StatusBadge tone="ok" dot>{Locale.label("mobile.checkin.checkedIn")}</StatusBadge>}
          <Tick on={selected} />
        </Box>
        {isExpanded && (
          <Box data-testid="checkin-person-times" sx={{ px: "12px", borderTop: `1px solid ${tc.border}`, display: "flex", flexDirection: "column", "&& > * + *": { borderTop: `1px solid ${tc.border}` } }}>
            {allTimes.map((st) => renderServiceTime(member, st, visitSessions))}
          </Box>
        )}
      </Box>
    );
  };

  const handleCheckin = () => {
    if (sending.current) return;
    const already: string[] = [];
    CheckinHelper.pendingVisits.forEach((pv) => {
      if (pv.visitSessions && pv.visitSessions.length > 0) {
        const existing = CheckinHelper.getVisitByPersonId(
          CheckinHelper.existingVisits,
          pv.personId || ""
        );
        if (CheckinHelper.isVisitToday(existing)) {
          const person = CheckinHelper.householdMembers.find((m) => m.id === pv.personId);
          if (person) already.push(person.name?.display || "Unknown");
        }
      }
    });
    if (already.length > 0) {
      setDuplicateNames(already);
      setShowDuplicateDialog(true);
    } else {
      doCheckin();
    }
  };

  const doCheckin = () => {
    if (sending.current) return;
    sending.current = true;
    setShowDuplicateDialog(false);
    setIsLoading(true);
    setError("");
    const peopleIds: number[] = ArrayHelper.getUniqueValues(
      CheckinHelper.householdMembers,
      "id"
    );
    const url =
      "/visits/checkin?serviceId=" +
      CheckinHelper.serviceId +
      "&peopleIds=" +
      encodeURIComponent(peopleIds.join(","));
    ApiHelper.post(url, CheckinHelper.pendingVisits, "AttendanceApi")
      .then((data) => onComplete(typeof data?.securityCode === "string" ? data.securityCode : undefined))
      .catch((e) => setError(checkinErrorLabel(e)))
      .finally(() => {
        sending.current = false;
        setIsLoading(false);
      });
  };

  const existingCode = (CheckinHelper.existingVisits as VisitWithCode[])?.find(
    (v) => !!v.securityCode
  )?.securityCode;

  const selectedCount = CheckinHelper.pendingVisits.filter((pv) => (pv.visitSessions?.length || 0) > 0).length;
  const submitLabel = isLoading
    ? Locale.label("mobile.checkin.checkingIn")
    : selectedCount === 0
      ? Locale.label("mobile.screens.completeCheckin")
      : selectedCount === 1
        ? Locale.label("mobile.serving.checkInOne")
        : Locale.label("mobile.serving.checkInPeople").replace("{}", String(selectedCount));

  const members = CheckinHelper.householdMembers || [];

  return (
    <>
      <Box>
        <PageHead
          title={service?.name || Locale.label("mobile.checkin.title")}
          lede={dotLine([service?.campus, allTimes.length === 1 && allTimes[0].name]) || undefined}
          sx={headSx}
        />
        <Box sx={{ mt: "6px" }}><TextLink onClick={onBack} data-testid="checkin-change-service">{Locale.label("mobile.checkin.changeService")}</TextLink></Box>
      </Box>

      <ListSection title={Locale.label("mobile.checkin.whosHereToday")} testId="checkin-household">
        {error && <Notice tone="error" testId="checkin-error">{error}</Notice>}
        {members.length === 0 ? (
          <Box data-testid="checkin-no-household" sx={{ ...cardSx, p: "16px" }}><QuietEmpty>{Locale.label("mobile.screens.noHouseholdMessage")}</QuietEmpty></Box>
        ) : members.map((m) => renderMember(m))}
      </ListSection>

      <Button fullWidth variant="contained" size="large" onClick={handleCheckin} disabled={isLoading} data-testid="checkin-submit-button" sx={bigButtonSx}>
        {submitLabel}
      </Button>

      <Box data-testid="checkin-code-note" sx={{ bgcolor: tc.goldBg, borderRadius: "16px", p: "12px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
        <Typography sx={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: tc.text }}>
          {Locale.label(existingCode ? "mobile.checkin.codeReady" : "mobile.checkin.codeNote")}
        </Typography>
        {existingCode && (
          <TextLink onClick={() => onComplete(existingCode)} data-testid="checkin-show-code-button">
            <QrCode2Icon sx={{ fontSize: 18 }} />{Locale.label("mobile.screens.showCheckinCode")}
          </TextLink>
        )}
      </Box>

      <Sheet
        open={showDuplicateDialog}
        onClose={() => setShowDuplicateDialog(false)}
        title={Locale.label("mobile.checkin.alreadyTitle")}
        maxWidth="xs"
        actions={<>
          <Button variant="outlined" onClick={() => setShowDuplicateDialog(false)}>{Locale.label("mobile.screens.cancel")}</Button>
          <Button variant="contained" onClick={doCheckin} data-testid="checkin-again-button">{Locale.label("mobile.checkin.checkInAgain")}</Button>
        </>}
      >
        <Typography>{Locale.label("mobile.screens.alreadyCheckedInBody").replace("{}", duplicateNames.join(", "))}</Typography>
      </Sheet>
    </>
  );
};

const CompleteStep = ({ securityCode, onDone }: { securityCode?: string; onDone: () => void }) => {
  useEffect(() => {
    if (securityCode) return undefined;
    const id = setTimeout(() => onDone(), 1500);
    return () => clearTimeout(id);
  }, [securityCode, onDone]);

  const placements = (CheckinHelper.pendingVisits || [])
    .filter((pv) => (pv.visitSessions?.length || 0) > 0)
    .map((pv) => {
      const person = (CheckinHelper.householdMembers || []).find((m) => m.id === pv.personId);
      const where = (pv.visitSessions || []).map((vs) => {
        const { group, time } = sessionGroupName(vs);
        return time ? `${group} · ${time}` : group;
      }).join(", ");
      return { id: pv.personId || "", name: person?.name?.display || "", where };
    })
    .filter((p) => p.name);

  return (
    <Box data-testid="checkin-complete" sx={{ display: "contents" }}>
      <PageHead
        title={securityCode ? Locale.label("mobile.screens.youreCheckedIn") : Locale.label("mobile.checkin.doneTitle")}
        lede={securityCode ? Locale.label("mobile.screens.showCodeAtStation") : Locale.label("mobile.screens.attendanceSaved")}
        sx={headSx}
      />
      {securityCode && (
        <Box data-testid="checkin-code-card" sx={{ bgcolor: tc.goldBg, borderRadius: "16px", p: "20px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
          {/* QR codes need a light quiet zone to scan, even in dark mode. */}
          <Box sx={{ borderRadius: "12px", p: "14px", bgcolor: "#FFFFFF", lineHeight: 0 }}>
            <QRCodeSVG value={securityCode} size={176} data-testid="checkin-qr-code" />
          </Box>
          <Box sx={{ textAlign: "center" }}>
            <Typography sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.6px", textTransform: "uppercase", color: tc.goldText }}>
              {Locale.label("mobile.checkin.code")}
            </Typography>
            <Typography data-testid="checkin-code" sx={{ fontSize: 40, lineHeight: "48px", fontWeight: 650, letterSpacing: "0.12em", fontVariantNumeric: "tabular-nums", color: tc.text }}>
              {securityCode}
            </Typography>
          </Box>
        </Box>
      )}
      {placements.length > 0 && (
        <ListSection title={Locale.label("mobile.serving.whereEveryoneIs")} testId="checkin-placements">
          <ListCard>{placements.map((p) => <ListRow key={p.id} label={p.name} line={p.where} />)}</ListCard>
        </ListSection>
      )}
      {securityCode && (
        <Button fullWidth variant="contained" size="large" onClick={onDone} data-testid="checkin-done-button" sx={bigButtonSx}>{Locale.label("mobile.screens.done")}</Button>
      )}
    </Box>
  );
};

export const CheckinPage = ({ config: _config }: Props) => {
  const context = useContext(UserContext);
  const [step, setStep] = useState<Step>("services");
  const [service, setService] = useState<ChosenService | null>(null);
  const [groupsMember, setGroupsMember] = useState<PersonInterface | null>(null);
  const [groupsTime, setGroupsTime] = useState<ServiceTimeInterface | null>(null);
  const [securityCode, setSecurityCode] = useState<string>("");

  // Each step starts at the top of the page, like a new screen would.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    try { window.scrollTo({ top: 0 }); } catch { /* nothing to scroll */ }
  }, [step]);

  const handleCompleteDone = useCallback(() => {
    CheckinHelper.clearData();
    setGroupsMember(null);
    setGroupsTime(null);
    setSecurityCode("");
    setService(null);
    setStep("services");
  }, []);

  const handleGroupSelected = useCallback(
    (group: GroupInterface | null) => {
      if (!groupsMember || !groupsTime) {
        setStep("household");
        return;
      }
      const groupId = group ? group.id || "" : "";
      const groupName = group ? group.name || "None" : "None";
      let visit: VisitInterface | null = CheckinHelper.getVisitByPersonId(
        CheckinHelper.pendingVisits,
        groupsMember.id || ""
      );
      if (visit === null) {
        visit = {
          personId: groupsMember.id,
          serviceId: groupsTime.serviceId,
          visitSessions: []
        };
        CheckinHelper.pendingVisits.push(visit);
      }
      const vs = visit.visitSessions || [];
      CheckinHelper.setGroup(vs, groupsTime.id!, groupId, groupName);
      if (!visit.visitSessions) visit.visitSessions = vs;
      setStep("household");
    },
    [groupsMember, groupsTime]
  );

  if (!context?.user?.firstName) {
    return (
      <Box>
        <PageHead title={Locale.label("mobile.checkin.signInTitle")} lede={Locale.label("mobile.checkin.signInBody")}>
          <Button variant="contained" component={Link} href="/mobile/login?returnUrl=/mobile/checkin">
            {Locale.label("mobile.components.signIn")}
          </Button>
        </PageHead>
      </Box>
    );
  }

  let content: React.ReactNode = null;
  if (step === "services") {
    content = <ServicesStep onSelected={(chosen) => { setService(chosen); setStep("household"); }} />;
  } else if (step === "household") {
    content = (
      <HouseholdStep
        service={service}
        onShowGroups={(member, time) => {
          setGroupsMember(member);
          setGroupsTime(time);
          setStep("groups");
        }}
        onComplete={(code) => {
          setSecurityCode(code || "");
          setStep("complete");
        }}
        onBack={() => setStep("services")}
      />
    );
  } else if (step === "groups" && groupsMember && groupsTime) {
    content = (
      <GroupsStep
        member={groupsMember}
        time={groupsTime}
        onSelected={handleGroupSelected}
        onBack={() => setStep("household")}
      />
    );
  } else if (step === "complete") {
    content = <CompleteStep securityCode={securityCode} onDone={handleCompleteDone} />;
  }

  return <Box data-testid="checkin-screen" data-step={step} sx={screenSx}>{content}</Box>;
};
