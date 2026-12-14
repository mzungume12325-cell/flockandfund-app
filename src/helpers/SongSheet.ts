// Chord sheet logic for the member app's song screens (Flock & Fund addition).
// Songs are stored the way B1 stores them: "[G]Amazing [C]grace" with "[Verse 1]" lines as section names.
// Everything here is pure, so it runs in unit tests without a browser.

export interface SheetChunk { chord?: string; text: string }
export interface SheetLine { chunks: SheetChunk[] }
export interface SheetSection { label: string; kind: "lyrics" | "tab"; lines: SheetLine[]; tab: string[] }

export interface ChordShape { frets: number[]; baseFret: number }

const SHARP_NAMES = [
  "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"
];
const FLAT_NAMES = [
  "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"
];

const NOTE_INDEX: Record<string, number> = { C: 0, "B#": 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, Fb: 4, F: 5, "E#": 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11, Cb: 11 };

// The names shown on the key picker: the spelling most players expect for each of the 12 keys.
export const KEY_NAMES = [
  "C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"
];

const CHORD_RE = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|\+|-|°|ø|\d|\(|\)|#|b)*(?:\/[A-G][#b]?)?$/;
const mod12 = (n: number) => ((n % 12) + 12) % 12;

// Straight sharps and flats read better on a phone as the real music signs.
export const prettyChord = (chord: string) => chord.replace(/([A-G])#/g, "$1♯").replace(/([A-G])b/g, "$1♭");

export class SongSheet {

  static isChord = (s: string) => CHORD_RE.test(s.trim());

  // Semitone (0-11) of a key or chord root: "G" -> 7, "F#m" -> 6, "Bb" -> 10. Undefined when it is not a note.
  static keyIndex = (key?: string | null): number | undefined => {
    const m = /^([A-G][#b]?)/.exec((key || "").trim());
    return m ? NOTE_INDEX[m[1]] : undefined;
  };

  static isMinorKey = (key?: string | null) => /^[A-G][#b]?(m|min|minor)$/i.test((key || "").trim()) && !/maj/i.test(key || "");

  // Keys written with flats. Chords transposed into one of these read as Bb/Eb, not A#/D#.
  static prefersFlats = (keyIdx: number, minor = false) => (minor ? [0, 2, 5, 7, 10, 3] : [5, 10, 3, 8, 1]).includes(mod12(keyIdx));

  static keyName = (keyIdx: number, minor = false) => {
    const i = mod12(keyIdx);
    const name = minor ? (SongSheet.prefersFlats(i, true) ? FLAT_NAMES[i] : SHARP_NAMES[i]) : KEY_NAMES[i];
    return name + (minor ? "m" : "");
  };

  private static transposeNote = (note: string, steps: number, flats: boolean) => {
    const idx = NOTE_INDEX[note];
    if (idx === undefined) return note;
    return (flats ? FLAT_NAMES : SHARP_NAMES)[mod12(idx + steps)];
  };

  // "G/B" up 2 -> "A/C#". Anything that is not a chord (a note to the band, "N.C.") comes back unchanged.
  static transposeChord = (chord: string, steps: number, flats = false) => {
    if (!steps || !SongSheet.isChord(chord)) return chord;
    return chord.trim().split("/").map((part) => {
      const m = /^([A-G][#b]?)(.*)$/.exec(part);
      return m ? SongSheet.transposeNote(m[1], steps, flats) + m[2] : part;
    }).join("/");
  };

  static parseLine = (line: string): SheetLine => {
    const chunks: SheetChunk[] = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0;
    let chord: string | undefined;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const text = line.slice(last, m.index);
      if (text || chord !== undefined) chunks.push({ chord, text });
      chord = m[1].trim();
      last = re.lastIndex;
    }
    const rest = line.slice(last);
    if (rest || chord !== undefined) chunks.push({ chord, text: rest });
    return { chunks: chunks.filter((c) => c.chord || c.text) };
  };

  // Turns the stored text into sections. A line that is only "[Name]" starts a section, unless the
  // name is a chord (a bar of music with no words). A section called "Tab" keeps its lines as typed.
  static parse = (lyrics?: string | null): SheetSection[] => {
    const sections: SheetSection[] = [];
    let current: SheetSection | null = null;
    const start = (label: string, kind: "lyrics" | "tab" = /\btab\b/i.test(label) ? "tab" : "lyrics") => {
      current = { label, kind, lines: [], tab: [] };
      sections.push(current);
      return current;
    };
    for (const raw of (lyrics || "").replace(/\r/g, "").split("\n")) {
      const line = raw.trimEnd();
      const trimmed = line.trim();
      const directive = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i.exec(trimmed);
      if (directive) {
        const name = directive[1].toLowerCase();
        const value = directive[2] || "";
        if (name === "sot" || name === "start_of_tab") start(value || "Tab", "tab");
        else if (name === "eot" || name === "end_of_tab") current = null;
        else if (name === "c" || name === "comment" || name === "ci" || name === "comment_italic") start(value);
        else if (name === "soc" || name === "start_of_chorus") start(value || "Chorus");
        else if (name === "sov" || name === "start_of_verse") start(value || "Verse");
        else if (name === "sob" || name === "start_of_bridge") start(value || "Bridge");
        continue;
      }
      const header = /^\[([^[\]]*)\]$/.exec(trimmed);
      if (header && !SongSheet.isChord(header[1])) { start(header[1].trim()); continue; }
      const section: SheetSection = current || start("");
      if (section.kind === "tab") {
        if (trimmed) section.tab.push(line);
      } else if (trimmed) section.lines.push(SongSheet.parseLine(trimmed));
    }
    return sections.filter((s) => s.label || s.lines.length > 0 || s.tab.length > 0);
  };

  static transpose = (sections: SheetSection[], steps: number, flats: boolean): SheetSection[] => {
    if (!steps) return sections;
    return sections.map((s) => ({
      ...s,
      lines: s.lines.map((l) => ({ chunks: l.chunks.map((c) => (c.chord ? { ...c, chord: SongSheet.transposeChord(c.chord, steps, flats) } : c)) }))
    }));
  };

  // Every different chord in the song, in the order it first appears.
  static chordsUsed = (sections: SheetSection[]): string[] => {
    const seen = new Set<string>();
    sections.forEach((s) => s.lines.forEach((l) => l.chunks.forEach((c) => { if (c.chord && SongSheet.isChord(c.chord)) seen.add(c.chord); })));
    return [...seen];
  };

  // What the player needs: how far to move the written chords so the song sounds in `targetIdx`
  // while they finger the shapes for a capo on fret `capo`.
  static playSteps = (writtenIdx: number, targetIdx: number, capo: number) => {
    const steps = mod12(targetIdx - capo - writtenIdx);
    return steps > 6 ? steps - 12 : steps;
  };

  // The key whose chord shapes are under the fingers when a capo is on.
  static shapesKeyIndex = (targetIdx: number, capo: number) => mod12(targetIdx - capo);

  static shape = (chord: string): ChordShape | undefined => {
    const m = /^([A-G][#b]?)([^/]*)/.exec(chord.trim());
    if (!m) return undefined;
    const idx = NOTE_INDEX[m[1]];
    if (idx === undefined) return undefined;
    const quality = m[2].replace(/^min/, "m").replace(/^M(?=7)/, "maj");
    const frets = SHAPES[SHARP_NAMES[idx] + quality] || SHAPES[FLAT_NAMES[idx] + quality];
    if (!frets) return undefined;
    const pressed = frets.filter((f) => f > 0);
    const max = Math.max(0, ...pressed);
    const baseFret = max > 4 ? Math.min(...pressed) : 1;
    return { frets, baseFret };
  };

  // Puts a chord into the text at the cursor and returns the new text with where the cursor should go.
  static insertChord = (text: string, position: number, chord: string) => {
    const at = Math.max(0, Math.min(position, text.length));
    const token = "[" + chord + "]";
    return { text: text.slice(0, at) + token + text.slice(at), cursor: at + token.length };
  };

  // Adds a new part ("Verse", "Chorus", "Tab") at the end, numbering verses after the ones already there.
  static addPart = (text: string, part: string) => {
    let label = part;
    if (part === "Verse") {
      const count = (text.match(/^\[Verse\b[^\]]*\]\s*$/gim) || []).length;
      label = "Verse " + (count + 1);
    }
    const body = part === "Tab" ? "e|----------------|\nB|----------------|\nG|----------------|\nD|----------------|\nA|----------------|\nE|----------------|\n" : "";
    const base = text.replace(/\s+$/, "");
    const next = (base ? base + "\n\n" : "") + "[" + label + "]\n" + body;
    return { text: next, cursor: next.length };
  };

  // Reads a ChordPro file from another chord app and turns it into the text B1 stores.
  static importChordPro = (file: string) => {
    const meta: { title?: string; artist?: string; key?: string; bpm?: number } = {};
    const out: string[] = [];
    for (const raw of file.replace(/\r/g, "").split("\n")) {
      const line = raw.trimEnd();
      if (line.trim().startsWith("#")) continue;
      const d = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i.exec(line.trim());
      if (!d) { out.push(line); continue; }
      const name = d[1].toLowerCase();
      const value = (d[2] || "").trim();
      if (name === "title" || name === "t") meta.title = value;
      else if (name === "artist" || name === "subtitle" || name === "st" || name === "composer") meta.artist = meta.artist || value;
      else if (name === "key") meta.key = value;
      else if (name === "tempo") meta.bpm = parseInt(value, 10) || undefined;
      else if (name === "c" || name === "comment" || name === "ci" || name === "comment_italic") out.push("[" + value + "]");
      else if (name === "soc" || name === "start_of_chorus") out.push("[" + (value || "Chorus") + "]");
      else if (name === "sov" || name === "start_of_verse") out.push("[" + (value || "Verse") + "]");
      else if (name === "sob" || name === "start_of_bridge") out.push("[" + (value || "Bridge") + "]");
      else if (name === "sot" || name === "start_of_tab") out.push("[" + (value || "Tab") + "]");
      else if (/^(eoc|eov|eob|eot|end_of_)/.test(name)) out.push("");
    }
    const lyrics = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return { ...meta, lyrics };
  };
}

// Open-position guitar shapes, low E string first. -1 is a string that is not played.
/* eslint-disable object-property-newline */
const SHAPES: Record<string, number[]> = {
  C: [-1, 3, 2, 0, 1, 0], C7: [-1, 3, 2, 3, 1, 0], Cmaj7: [-1, 3, 2, 0, 0, 0], Cadd9: [-1, 3, 2, 0, 3, 3], Csus4: [-1, 3, 3, 0, 1, 1], Cm: [-1, 3, 5, 5, 4, 3],
  "C#m": [-1, 4, 6, 6, 5, 4], "C#": [-1, 4, 6, 6, 6, 4], "C#m7": [-1, 4, 6, 4, 5, 4],
  D: [-1, -1, 0, 2, 3, 2], D7: [-1, -1, 0, 2, 1, 2], Dm: [-1, -1, 0, 2, 3, 1], Dm7: [-1, -1, 0, 2, 1, 1], Dmaj7: [-1, -1, 0, 2, 2, 2], Dsus4: [-1, -1, 0, 2, 3, 3], Dsus2: [-1, -1, 0, 2, 3, 0], Dsus: [-1, -1, 0, 2, 3, 3],
  "D#": [-1, 6, 8, 8, 8, 6], Eb: [-1, 6, 8, 8, 8, 6],
  E: [0, 2, 2, 1, 0, 0], E7: [0, 2, 0, 1, 0, 0], Em: [0, 2, 2, 0, 0, 0], Em7: [0, 2, 2, 0, 3, 0], Esus4: [0, 2, 2, 2, 0, 0], Esus: [0, 2, 2, 2, 0, 0],
  F: [1, 3, 3, 2, 1, 1], Fmaj7: [-1, -1, 3, 2, 1, 0], Fm: [1, 3, 3, 1, 1, 1], F7: [1, 3, 1, 2, 1, 1],
  "F#": [2, 4, 4, 3, 2, 2], "F#m": [2, 4, 4, 2, 2, 2], "F#m7": [2, 4, 2, 2, 2, 2], "F#7": [2, 4, 2, 3, 2, 2],
  G: [3, 2, 0, 0, 0, 3], G7: [3, 2, 0, 0, 0, 1], Gmaj7: [3, 2, 0, 0, 0, 2], Gsus4: [3, 3, 0, 0, 1, 3], Gsus: [3, 3, 0, 0, 1, 3], Gm: [3, 5, 5, 3, 3, 3],
  "G#": [4, 6, 6, 5, 4, 4], "G#m": [4, 6, 6, 4, 4, 4], Ab: [4, 6, 6, 5, 4, 4],
  A: [-1, 0, 2, 2, 2, 0], A7: [-1, 0, 2, 0, 2, 0], Am: [-1, 0, 2, 2, 1, 0], Am7: [-1, 0, 2, 0, 1, 0], Amaj7: [-1, 0, 2, 1, 2, 0], Asus4: [-1, 0, 2, 2, 3, 0], Asus2: [-1, 0, 2, 2, 0, 0], Asus: [-1, 0, 2, 2, 3, 0],
  "A#": [-1, 1, 3, 3, 3, 1], Bb: [-1, 1, 3, 3, 3, 1], "A#m": [-1, 1, 3, 3, 2, 1], Bbm: [-1, 1, 3, 3, 2, 1],
  B: [-1, 2, 4, 4, 4, 2], B7: [-1, 2, 1, 2, 0, 2], Bm: [-1, 2, 4, 4, 3, 2], Bm7: [-1, 2, 0, 2, 0, 2], Bsus4: [-1, 2, 4, 4, 5, 2]
};
