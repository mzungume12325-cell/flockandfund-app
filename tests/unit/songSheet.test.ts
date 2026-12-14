import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SongSheet, prettyChord } from "../../src/helpers/SongSheet.ts";

const SONG = "[Verse 1]\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat [G]saved a [Em]wretch like [D]me\n\n[Verse 2]\n'Twas [G]grace that [G7]taught my [C]heart to [G/B]fear";

describe("SongSheet.parse", () => {
  it("splits a song into named sections and chord chunks", () => {
    const s = SongSheet.parse(SONG);
    assert.deepEqual(s.map((x) => x.label), ["Verse 1", "Verse 2"]);
    assert.equal(s[0].lines.length, 2);
    assert.deepEqual(s[0].lines[0].chunks, [{ chord: "G", text: "Amazing " }, { chord: "G7", text: "grace, how " }, { chord: "C", text: "sweet the " }, { chord: "G", text: "sound" }]);
    assert.deepEqual(s[0].lines[1].chunks[0], { chord: undefined, text: "That " });
  });

  it("keeps a chord in the middle of a word attached to the right letters", () => {
    assert.deepEqual(SongSheet.parseLine("re[D]lieved").chunks, [{ chord: undefined, text: "re" }, { chord: "D", text: "lieved" }]);
  });

  it("treats a line that is only a chord as music, not a section name", () => {
    const s = SongSheet.parse("[Intro]\n[G]\n[Em7]");
    assert.equal(s.length, 1);
    assert.equal(s[0].label, "Intro");
    assert.deepEqual(s[0].lines.map((l) => l.chunks[0].chord), ["G", "Em7"]);
  });

  it("keeps a line that starts and ends with a chord as a lyric line", () => {
    const s = SongSheet.parse("[D]Waking or [G]sleeping, Thy [D]presence my [A]light.[D]");
    assert.equal(s[0].label, "");
    assert.equal(s[0].lines[0].chunks.length, 5);
  });

  it("puts words before the first section name in an unnamed section", () => {
    const s = SongSheet.parse("Just words\n\n[Chorus]\nMore words");
    assert.deepEqual(s.map((x) => x.label), ["", "Chorus"]);
  });

  it("keeps guitar tab exactly as typed", () => {
    const s = SongSheet.parse("[Intro Tab]\ne|---3---|\nB|-0---0-|\n\n[Verse 1]\n[G]Words");
    assert.equal(s[0].kind, "tab");
    assert.deepEqual(s[0].tab, ["e|---3---|", "B|-0---0-|"]);
    assert.equal(s[1].kind, "lyrics");
  });

  it("understands ChordPro directives from other apps", () => {
    const s = SongSheet.parse("{title: Test}\n{comment: Verse 1}\n[C]One\n{soc}\n[F]Two\n{eoc}\n{sot}\ne|-0-|\n{eot}");
    assert.deepEqual(s.map((x) => [x.label, x.kind]), [["Verse 1", "lyrics"], ["Chorus", "lyrics"], ["Tab", "tab"]]);
  });

  it("returns nothing for an empty song", () => {
    assert.deepEqual(SongSheet.parse(""), []);
    assert.deepEqual(SongSheet.parse(null), []);
  });
});

describe("SongSheet transposing", () => {
  it("moves chords up and down, slash chords too", () => {
    assert.equal(SongSheet.transposeChord("G", 2), "A");
    assert.equal(SongSheet.transposeChord("G/B", 2), "A/C#");
    assert.equal(SongSheet.transposeChord("Em7", -2), "Dm7");
    assert.equal(SongSheet.transposeChord("Bsus4", 1), "Csus4");
  });

  it("spells flat keys with flats", () => {
    assert.equal(SongSheet.transposeChord("A", 1, true), "Bb");
    assert.equal(SongSheet.transposeChord("A", 1, false), "A#");
    assert.equal(SongSheet.prefersFlats(5), true);
    assert.equal(SongSheet.prefersFlats(7), false);
    assert.equal(SongSheet.prefersFlats(2, true), true);
  });

  it("leaves band notes that are not chords alone", () => {
    assert.equal(SongSheet.transposeChord("N.C.", 3), "N.C.");
    assert.equal(SongSheet.transposeChord("x2", 3), "x2");
  });

  it("transposes a whole song and lists its chords in order", () => {
    const up = SongSheet.transpose(SongSheet.parse(SONG), 2, false);
    assert.deepEqual(SongSheet.chordsUsed(up), ["A", "A7", "D", "F#m", "E", "A/C#"]);
    assert.deepEqual(SongSheet.chordsUsed(SongSheet.parse(SONG)), ["G", "G7", "C", "Em", "D", "G/B"]);
  });

  it("works out the chords to finger with a capo", () => {
    const g = SongSheet.keyIndex("G") as number;
    const a = SongSheet.keyIndex("A") as number;
    assert.equal(SongSheet.playSteps(g, a, 2), 0);
    assert.equal(SongSheet.playSteps(g, a, 0), 2);
    assert.equal(SongSheet.playSteps(g, g, 3), -3);
    assert.equal(SongSheet.keyName(SongSheet.shapesKeyIndex(a, 2)), "G");
    assert.equal(SongSheet.keyName(SongSheet.shapesKeyIndex(g, 3)), "E");
  });

  it("reads keys, minor keys included", () => {
    assert.equal(SongSheet.keyIndex("F#m"), 6);
    assert.equal(SongSheet.keyIndex("Bb"), 10);
    assert.equal(SongSheet.keyIndex(""), undefined);
    assert.equal(SongSheet.isMinorKey("Em"), true);
    assert.equal(SongSheet.isMinorKey("E"), false);
    assert.equal(SongSheet.keyName(4, true), "Em");
    assert.equal(SongSheet.keyName(1), "Db");
  });
});

describe("SongSheet chord shapes", () => {
  it("knows the common open chords", () => {
    assert.deepEqual(SongSheet.shape("G"), { frets: [3, 2, 0, 0, 0, 3], baseFret: 1 });
    assert.deepEqual(SongSheet.shape("D")?.frets, [-1, -1, 0, 2, 3, 2]);
  });

  it("finds a chord under either spelling and ignores the bass note", () => {
    assert.deepEqual(SongSheet.shape("A#")?.frets, SongSheet.shape("Bb")?.frets);
    assert.deepEqual(SongSheet.shape("G/B")?.frets, SongSheet.shape("G")?.frets);
  });

  it("starts a high chord at its lowest fret", () => {
    assert.equal(SongSheet.shape("C#m")?.baseFret, 4);
  });

  it("has no shape for a chord it does not know", () => {
    assert.equal(SongSheet.shape("G13b9"), undefined);
  });
});

describe("SongSheet editing", () => {
  it("drops a chord in at the cursor", () => {
    assert.deepEqual(SongSheet.insertChord("Amazing grace", 8, "C"), { text: "Amazing [C]grace", cursor: 11 });
  });

  it("numbers a new verse after the ones already there", () => {
    assert.equal(SongSheet.addPart("[Verse 1]\nWords", "Verse").text, "[Verse 1]\nWords\n\n[Verse 2]\n");
    assert.equal(SongSheet.addPart("", "Chorus").text, "[Chorus]\n");
  });

  it("starts a tab with six empty strings", () => {
    const t = SongSheet.addPart("", "Tab").text;
    assert.equal(SongSheet.parse(t)[0].tab.length, 6);
  });

  it("brings in a ChordPro file", () => {
    const r = SongSheet.importChordPro("{title: Amazing Grace}\n{artist: John Newton}\n{key: G}\n{tempo: 80}\n# a note\n{comment: Verse 1}\n[G]Amazing [C]grace\n{soc}\n[D]Sing\n{eoc}");
    assert.equal(r.title, "Amazing Grace");
    assert.equal(r.artist, "John Newton");
    assert.equal(r.key, "G");
    assert.equal(r.bpm, 80);
    assert.equal(r.lyrics, "[Verse 1]\n[G]Amazing [C]grace\n[Chorus]\n[D]Sing");
  });
});

describe("prettyChord", () => {
  it("shows real sharp and flat signs", () => {
    assert.equal(prettyChord("F#m7"), "F♯m7");
    assert.equal(prettyChord("Bb/D"), "B♭/D");
    assert.equal(prettyChord("Dsus4"), "Dsus4");
  });
});
