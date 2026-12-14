"use client";

import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, Skeleton, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import { ApiHelper, DateHelper, Locale, UserHelper } from "@churchapps/apphelper";
import { Permissions } from "@churchapps/helpers";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import UserContext from "@/context/UserContext";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import type { PlanItemInterface } from "@/helpers";
import { SongSheet, prettyChord } from "@/helpers/SongSheet";
import { SongStore, type SetListCopy, type SetListSong } from "@/helpers/SongStore";
import { mobileTheme } from "../mobileTheme";
import { LoadErrorAlert } from "../LoadErrorAlert";
import { Eyebrow, PageHead, Plate, PlateSection, QuietEmpty, Row, RowList, SearchField, Sheet, SignInPrompt } from "../kit";
import { RoundButton } from "../songs/SongSheets";
import { SongEditor, type NewSongStart } from "../songs/SongEditor";
import { loadSongBundle } from "../songs/useSong";

const tc = mobileTheme.colors;

// The server files "edit plans" under DoingApi; the shared helpers list it under MembershipApi, where it never matches.
const PLANS_EDIT = { api: "DoingApi", contentType: "Plans", action: "Edit" };

interface Props { id: string; config: ConfigurationInterface }

const isSong = (pi: PlanItemInterface) => (pi.itemType === "song" || pi.itemType === "arrangementKey") && !!pi.relatedId;

const flatten = (items: PlanItemInterface[], out: PlanItemInterface[] = []) => {
  items.forEach((pi) => { out.push(pi); if (pi.children?.length) flatten(pi.children, out); });
  return out;
};

const formatDate = (date?: string) => {
  if (!date) return "";
  const d = DateHelper.toDate(date);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString(DateHelper.locale, { weekday: "long", month: "long", day: "numeric" });
};

const songMeta = (s: { key?: string; bpm?: number }) => [
  s.key ? Locale.label("mobile.songSheet.keyChip").replace("{}", prettyChord(s.key)) : "",
  s.bpm ? Locale.label("mobile.songSheet.bpm").replace("{}", String(s.bpm)) : ""
].filter(Boolean).join(" · ");

interface SetListData { copy: SetListCopy; items: PlanItemInterface[]; ministryId?: string; fromCopy: boolean; saved: number }

// Reads the plan, then fetches every song once so it is on the phone for Sunday.
const loadSetList = async (planId: string): Promise<SetListData> => {
  try {
    const [plan, items] = await Promise.all([ApiHelper.get(`/plans/${planId}`, "DoingApi"), ApiHelper.get(`/planItems/plan/${planId}`, "DoingApi")]);
    if (!plan?.id) throw new Error("Plan not found");
    const tree: PlanItemInterface[] = Array.isArray(items) ? items : [];
    let saved = 0;
    const songs: SetListSong[] = await Promise.all(flatten(tree).filter(isSong).map(async (pi) => {
      const song: SetListSong = { planItemId: pi.id || "", arrangementKeyId: pi.relatedId || "", title: pi.label || "" };
      try {
        const bundle = await loadSongBundle(song.arrangementKeyId);
        if (SongStore.saveSong(song.arrangementKeyId, bundle)) saved++;
        song.title = song.title || bundle.songDetail?.title || "";
        song.key = bundle.arrangementKey.keySignature || bundle.songDetail?.keySignature;
        song.bpm = bundle.arrangement.bpm || bundle.songDetail?.bpm;
      } catch { /* the row still shows; it just isn't saved */ }
      return song;
    }));
    const copy: SetListCopy = { planId, name: plan.name || "", serviceDate: plan.serviceDate ? String(plan.serviceDate) : undefined, songs };
    SongStore.saveSetList(copy);
    return { copy, items: tree, ministryId: plan.ministryId, fromCopy: false, saved };
  } catch (e) {
    const copy = SongStore.loadSetList(planId);
    if (copy) return { copy, items: [], fromCopy: true, saved: copy.songs.filter((s) => SongStore.hasSong(s.arrangementKeyId)).length };
    throw e;
  }
};

interface SearchRow { id: string; title?: string; artist?: string; arrangementKeyId: string; arrangementKeySignature?: string }

const AddSongSheet = ({ open, onClose, inList, onAdd, canWrite, onWrite }: { open: boolean; onClose: () => void; inList: Set<string>; onAdd: (row: SearchRow) => Promise<void>; canWrite: boolean; onWrite: (start: NewSongStart | null) => void }) => {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement | null>(null);

  useEffect(() => { const t = setTimeout(() => setQuery(searchText.trim()), 300); return () => clearTimeout(t); }, [searchText]);
  useEffect(() => { if (open) { setAdded([]); setError(""); setSearchText(""); } }, [open]);

  const { data: rows, isLoading } = useQuery<SearchRow[]>({
    queryKey: ["/songs/search", "ContentApi", query, "setlist"],
    queryFn: async () => { const d = await ApiHelper.get(`/songs/search?q=${encodeURIComponent(query)}&limit=200`, "ContentApi"); return Array.isArray(d) ? d : []; },
    enabled: open,
    placeholderData: keepPreviousData
  });

  // One row per song: the search returns a row for every key a song is saved in.
  const songs = useMemo(() => {
    const seen = new Map<string, SearchRow>();
    (rows || []).forEach((r) => { if (!seen.has(r.id) || inList.has(r.arrangementKeyId)) seen.set(r.id, r); });
    return [...seen.values()];
  }, [rows, inList]);

  const add = async (row: SearchRow) => {
    setBusy(row.arrangementKeyId);
    setError("");
    try { await onAdd(row); setAdded((a) => [...a, row.arrangementKeyId]); } catch { setError(Locale.label("mobile.songSheet.addFailed")); }
    setBusy("");
  };

  const readFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 200000) { setError(Locale.label("mobile.songSheet.fileTooBig")); return; }
    const parsed = SongSheet.importChordPro(await f.text());
    onWrite({ ...parsed, title: parsed.title || f.name.replace(/\.[^.]+$/, "") });
  };

  const doneLabel = added.length === 0 ? Locale.label("mobile.songSheet.done") : added.length === 1 ? Locale.label("mobile.songSheet.doneOne") : Locale.label("mobile.songSheet.doneMany").replace("{}", String(added.length));

  return (
    <Sheet open={open} onClose={onClose} title={Locale.label("mobile.songSheet.addSong")} actions={<Button variant="contained" fullWidth onClick={onClose} data-testid="add-song-done">{doneLabel}</Button>}>
      <SearchField value={searchText} onChange={setSearchText} label={Locale.label("mobile.songSheet.searchChurchSongs")} sx={{ mb: "12px" }} testId="add-song-search" />
      {error && <Alert severity="error" sx={{ mb: "8px" }}>{error}</Alert>}
      <Box sx={{ mb: "4px" }}><Eyebrow component="h3">{Locale.label("mobile.songSheet.yourSongs")}</Eyebrow></Box>
      {isLoading && !rows ? <Skeleton variant="rounded" height={120} /> : songs.length === 0 ? (
        <QuietEmpty>{query ? Locale.label("mobile.songs.noMatches") : Locale.label("mobile.songSheet.noSongsYet")}</QuietEmpty>
      ) : (
        <RowList>
          {songs.map((r) => {
            const isIn = inList.has(r.arrangementKeyId) || added.includes(r.arrangementKeyId);
            const meta = [r.artist, r.arrangementKeySignature ? Locale.label("mobile.songSheet.keyChip").replace("{}", prettyChord(r.arrangementKeySignature)) : "", added.includes(r.arrangementKeyId) ? Locale.label("mobile.songSheet.justAdded") : inList.has(r.arrangementKeyId) ? Locale.label("mobile.songSheet.inSetList") : ""].filter(Boolean).join(" · ");
            return (
              <Row
                key={r.id}
                data-testid="add-song-row"
                title={r.title}
                subtitle={meta}
                trailing={isIn ? (
                  <Box aria-label={Locale.label("mobile.songSheet.inSetList")} sx={{ width: 40, height: 40, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: tc.successBg, color: tc.success, flex: "none" }}><CheckIcon sx={{ fontSize: 20 }} /></Box>
                ) : (
                  <RoundButton label={Locale.label("mobile.songSheet.addNamed").replace("{}", r.title || "")} onClick={() => add(r)} disabled={busy === r.arrangementKeyId} size={40} testId="add-song-plus"><AddIcon sx={{ fontSize: 20 }} /></RoundButton>
                )}
              />
            );
          })}
        </RowList>
      )}
      {canWrite && (<>
        <Box sx={{ mt: "16px", mb: "4px" }}><Eyebrow component="h3">{Locale.label("mobile.songSheet.notInSongs")}</Eyebrow></Box>
        <RowList>
          <Row leading={<EditOutlinedIcon sx={{ color: tc.primary }} />} title={Locale.label("mobile.songSheet.writeNew")} subtitle={Locale.label("mobile.songSheet.writeNewHelp")} chevron onClick={() => onWrite(null)} data-testid="add-song-write" />
          <Row leading={<InsertDriveFileOutlinedIcon sx={{ color: tc.primary }} />} title={Locale.label("mobile.songSheet.bringFile")} subtitle={Locale.label("mobile.songSheet.bringFileHelp")} chevron onClick={() => file.current?.click()} data-testid="add-song-file" />
        </RowList>
        <input ref={file} type="file" accept=".cho,.crd,.chopro,.chordpro,.pro,.txt,text/plain" hidden onChange={readFile} data-testid="add-song-file-input" />
      </>)}
    </Sheet>
  );
};

export const SetListDetail = ({ id }: Props) => {
  const context = useContext(UserContext);
  const loggedIn = !!context?.user?.firstName;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [writing, setWriting] = useState<{ start: NewSongStart | null } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<SetListData>({ queryKey: ["setList", id], queryFn: () => loadSetList(id), enabled: loggedIn, retry: false, staleTime: 0 });

  if (!loggedIn) return <SignInPrompt title={Locale.label("mobile.songs.signedOutTitle")} lede={Locale.label("mobile.songs.signedOutBody")} />;
  if (isLoading) return <Box sx={{ px: { xs: "16px", md: 0 } }}><Skeleton variant="text" width="50%" height={36} /><Skeleton variant="rounded" height={240} sx={{ mt: 2 }} /></Box>;
  if (isError || !data) return <Box sx={{ px: { xs: "16px", md: 0 } }}><LoadErrorAlert onRetry={() => refetch()} /></Box>;

  const { copy, items, fromCopy, saved } = data;
  const inMinistry = !!data.ministryId && !!UserHelper.currentUserChurch?.groups?.some((g: { id?: string }) => g.id === data.ministryId);
  const canEdit = !fromCopy && (UserHelper.checkAccess(PLANS_EDIT) || inMinistry);
  const canWrite = !fromCopy && UserHelper.checkAccess(Permissions.contentApi.content.edit);
  const inList = new Set(copy.songs.map((s) => s.arrangementKeyId));
  const allSaved = copy.songs.length > 0 && saved >= copy.songs.length;

  // New songs go under the heading that already holds songs, or the last heading, or a new "Songs" heading.
  const addToPlan = async (arrangementKeyId: string, title: string) => {
    const headers = items.filter((pi) => pi.itemType === "header");
    let parent = [...headers].reverse().find((h) => (h.children || []).some(isSong)) || headers[headers.length - 1];
    if (!parent) {
      const [created] = await ApiHelper.post("/planItems", [{ planId: id, itemType: "header", label: Locale.label("mobile.screenTitles.songs"), sort: items.length + 1 }], "DoingApi");
      parent = created;
    }
    const sort = Math.max(0, ...(parent.children || []).map((c) => c.sort || 0)) + 1;
    const [saved] = await ApiHelper.post("/planItems", [{ planId: id, parentId: parent.id, itemType: "arrangementKey", relatedId: arrangementKeyId, label: title, sort }], "DoingApi");
    if (!saved?.id) throw new Error("Not saved");
    parent.children = [...(parent.children || []), saved];
  };

  const finishAdding = () => { setAdding(false); queryClient.invalidateQueries({ queryKey: ["setList", id] }); };

  return (
    <Box data-testid="setlist-screen">
      <PageHead title={Locale.label("mobile.songSheet.setList")} lede={[copy.name, formatDate(copy.serviceDate)].filter(Boolean).join(" · ")} />
      {copy.songs.length > 0 && (
        <Box data-testid="setlist-saved" sx={{ display: "flex", alignItems: "center", gap: "12px", p: "12px", mb: "16px", mx: { xs: "12px", md: 0 }, borderRadius: "10px", bgcolor: allSaved ? tc.successBg : tc.warningBg }}>
          {allSaved && <CheckIcon sx={{ color: tc.success }} />}
          <Box>
            <Typography sx={{ fontSize: 15, lineHeight: "21px", fontWeight: 650, color: tc.text }}>
              {fromCopy ? Locale.label("mobile.songSheet.offlineTitle") : allSaved ? Locale.label("mobile.songSheet.savedTitle") : Locale.label("mobile.songSheet.notSavedTitle")}
            </Typography>
            <Typography sx={{ fontSize: 13, lineHeight: "18px", color: tc.textSecondary }}>
              {allSaved ? Locale.label("mobile.songSheet.savedBody").replace("{}", String(copy.songs.length)) : Locale.label("mobile.songSheet.notSavedBody").replace("{saved}", String(saved)).replace("{all}", String(copy.songs.length))}
            </Typography>
          </Box>
        </Box>
      )}
      <Plate>
        <PlateSection>
          {copy.songs.length === 0 ? <QuietEmpty>{Locale.label("mobile.songSheet.setListEmpty")}</QuietEmpty> : (
            <RowList>
              {copy.songs.map((s, i) => (
                <Row
                  key={s.planItemId || i}
                  data-testid="setlist-row"
                  href={`/mobile/songs/${s.arrangementKeyId}?plan=${id}`}
                  leading={<Box sx={{ width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: tc.chip, color: tc.onChip, fontSize: 15, fontWeight: 650, flex: "none" }}>{i + 1}</Box>}
                  title={s.title}
                  subtitle={songMeta(s)}
                  chevron
                />
              ))}
            </RowList>
          )}
        </PlateSection>
      </Plate>
      {canEdit && <Button variant="outlined" fullWidth size="large" startIcon={<AddIcon />} onClick={() => setAdding(true)} sx={{ mt: "16px", mx: { xs: "12px", md: 0 }, width: { xs: "calc(100% - 24px)", md: "100%" } }} data-testid="setlist-add">{Locale.label("mobile.songSheet.addSong")}</Button>}
      <Typography sx={{ fontSize: 13, color: tc.textSecondary, mt: "12px", px: { xs: "16px", md: 0 } }}>{Locale.label("mobile.songSheet.setListFoot")}</Typography>

      <AddSongSheet open={adding} onClose={finishAdding} inList={inList} canWrite={canWrite} onAdd={(row) => addToPlan(row.arrangementKeyId, row.title || "")} onWrite={(start) => setWriting({ start })} />
      <SongEditor
        open={!!writing}
        onClose={() => setWriting(null)}
        start={writing?.start || {}}
        onSaved={async (arrangementKeyId) => {
          setWriting(null);
          if (!arrangementKeyId) return;
          try {
            const bundle = await loadSongBundle(arrangementKeyId);
            await addToPlan(arrangementKeyId, bundle.songDetail?.title || "");
          } catch { /* the song exists in the library even if adding it to the plan failed */ }
          finishAdding();
          router.push(`/mobile/songs/${arrangementKeyId}?plan=${id}`);
        }}
      />
    </Box>
  );
};
