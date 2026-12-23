// Flock & Fund: the words search results and shared links show for a church page. Pure, so it can be unit tested.
import type { SectionInterface } from "./interfaces";
import { getAnswers, walkSections } from "../components/seo/pageElements";

const MAX_DESCRIPTION = 155;
const MIN_PARAGRAPH = 40;
const TEXT_ELEMENTS = ["text", "textWithPhoto", "card"];
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" };

const fromCodePoint = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "");

/** Page HTML as one line of plain words. */
export const plainText = (html?: string | null): string => (html || "")
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|blockquote)\b[^>]*>/gi, " ")
  .replace(/<\/?[a-z][^>]*>/gi, "")
  .replace(/&#(\d+);/g, (_m, n) => fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_m, n) => fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, " ")
  .trim();

/** Cuts at a word near the length search results show. */
export const clip = (text: string, max = MAX_DESCRIPTION): string => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, "") + "…";
};

const isHidden = (item: { styles?: { desktop?: Record<string, string>; mobile?: Record<string, string> } }) =>
  item.styles?.desktop?.display === "none" && item.styles?.mobile?.display === "none";

/** The first paragraph a visitor reads on the page: not a heading, a button, the footer or something hidden. */
export const firstParagraph = (sections?: SectionInterface[]): string => {
  let found = "";
  walkSections((sections || []).filter((s) => (!s.zone || s.zone === "main") && !isHidden(s)), (el) => {
    if (found || !TEXT_ELEMENTS.includes(el.elementType || "") || isHidden(el)) return;
    const html = String(getAnswers(el).text || "")
      .replace(/<h([1-6])\b[\s\S]*?<\/h\1>/gi, "</p>")
      .replace(/<a\b[^>]*\bbtn\b[\s\S]*?<\/a>/gi, "");
    found = html.split(/<\/(?:p|div|li|blockquote)>/i).map(plainText).find((p) => p.length >= MIN_PARAGRAPH) || "";
  });
  return found;
};

/** The first candidate with words in it, cut to length. */
export const pickDescription = (...candidates: (string | null | undefined)[]): string => {
  for (const candidate of candidates) {
    const text = plainText(candidate);
    if (text) return clip(text);
  }
  return "";
};

/** "Sermons - Grace Church"; only the church's name when the page has no name of its own. */
export const pageTitle = (title: string | null | undefined, churchName?: string): string => {
  const own = (title || "").trim();
  const church = (churchName || "").trim();
  if (!own || own === church) return church;
  return church ? own + " - " + church : own;
};

/** Puts names into a translated sentence with {church}-style gaps. */
export const fill = (sentence: string, values: Record<string, string | undefined>): string =>
  sentence.replace(/\{(\w+)\}/g, (_m, key) => (values[key] || "").trim());
