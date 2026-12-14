// What the song screens keep on this phone (Flock & Fund addition): each person's own key, capo and
// notes for a song, how they like the page to look, and a copy of the songs so a set list opens
// without internet. It is kept in the browser only; nothing here is sent to the server.
import type { ArrangementInterface, ArrangementKeyInterface, SongDetailInterface } from "./interfaces";

export interface SongPrefs {
  keyIndex: number | null; // null = play it in the team's key
  capo: number;
  notes: Record<string, string>; // "section:line" -> note
}

export interface SongDisplay {
  textSize: number; // 0 small .. 3 largest
  showChords: boolean;
  diagrams: boolean;
  keepAwake: boolean;
  speed: number; // 1 slow .. 5 fast
}

export interface SongBundle {
  arrangementKey: ArrangementKeyInterface;
  arrangement: ArrangementInterface;
  songDetail: SongDetailInterface | null;
}

export interface SetListSong { planItemId: string; arrangementKeyId: string; title: string; key?: string; bpm?: number }
export interface SetListCopy { planId: string; name: string; serviceDate?: string; songs: SetListSong[] }

export const DEFAULT_SONG_PREFS: SongPrefs = { keyIndex: null, capo: 0, notes: {} };
export const DEFAULT_SONG_DISPLAY: SongDisplay = { textSize: 1, showChords: true, diagrams: false, keepAwake: true, speed: 3 };

const PREFIX = "ff.song.";

const read = <T>(key: string): T | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

// Returns false when the phone refused (storage full or private browsing), so callers can say so.
const write = (key: string, value: unknown) => {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export class SongStore {
  static loadPrefs = (arrangementId: string): SongPrefs => ({ ...DEFAULT_SONG_PREFS, ...(read<SongPrefs>("prefs." + arrangementId) || {}) });
  static savePrefs = (arrangementId: string, prefs: SongPrefs) => write("prefs." + arrangementId, prefs);

  static loadDisplay = (): SongDisplay => ({ ...DEFAULT_SONG_DISPLAY, ...(read<SongDisplay>("display") || {}) });
  static saveDisplay = (display: SongDisplay) => write("display", display);

  static loadSong = (arrangementKeyId: string) => read<SongBundle>("copy." + arrangementKeyId);
  static saveSong = (arrangementKeyId: string, bundle: SongBundle) => write("copy." + arrangementKeyId, bundle);
  static hasSong = (arrangementKeyId: string) => !!SongStore.loadSong(arrangementKeyId);

  static loadSetList = (planId: string) => read<SetListCopy>("setlist." + planId);
  static saveSetList = (copy: SetListCopy) => write("setlist." + copy.planId, copy);
}
