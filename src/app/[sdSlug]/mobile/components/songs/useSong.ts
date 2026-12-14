"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiHelper } from "@churchapps/apphelper";
import { SongStore, type SongBundle } from "@/helpers/SongStore";

export const loadSongBundle = async (arrangementKeyId: string): Promise<SongBundle> => {
  const arrangementKey = await ApiHelper.get("/arrangementKeys/" + arrangementKeyId, "ContentApi");
  if (!arrangementKey?.arrangementId) throw new Error("Song not found");
  const arrangement = await ApiHelper.get("/arrangements/" + arrangementKey.arrangementId, "ContentApi");
  if (!arrangement?.id) throw new Error("Song not found");
  const songDetail = arrangement.songDetailId ? await ApiHelper.get("/songDetails/" + arrangement.songDetailId, "ContentApi").catch((): null => null) : null;
  return { arrangementKey, arrangement, songDetail };
};

// Loads a song and keeps a copy on the phone. When the server can't be reached, the copy is used.
export const useSong = (arrangementKeyId: string, enabled = true) => useQuery<{ bundle: SongBundle; fromCopy: boolean }>({
  queryKey: ["songBundle", arrangementKeyId],
  queryFn: async () => {
    try {
      const bundle = await loadSongBundle(arrangementKeyId);
      SongStore.saveSong(arrangementKeyId, bundle);
      return { bundle, fromCopy: false };
    } catch (e) {
      const copy = SongStore.loadSong(arrangementKeyId);
      if (copy) return { bundle: copy, fromCopy: true };
      throw e;
    }
  },
  enabled: enabled && !!arrangementKeyId,
  staleTime: 0,
  retry: false
});
