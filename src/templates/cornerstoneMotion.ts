// GENERATED from templates/site in the Flock & Fund repo by sync.mjs. Do not edit here.
// Flock & Fund: the Cornerstone template's motion. Blocks rise and fade in as they scroll into view, cards follow
// one after another, split sections slide in from each side, photos unveil from the bottom, and a thin line along
// the top shows how far down the page you are. Started by the member site's Theme.tsx for Cornerstone sites;
// copied into B1App by templates/site/sync.mjs: edit it here.
//
// Nothing is hidden until this script runs, so a page without it (or with motion turned off on the device) shows
// everything at once. Blocks already on screen when the page opens are shown straight away, never re-hidden.
// The look of each kind (up, rise, left, right, image) lives in cornerstone.css under html.ffc-motion.

export type CsRevealKind = "up" | "rise" | "left" | "right" | "image";

const STEP_MS = 90; // the gap between cards in one row
const MAX_STEPS = 4;
const SECTIONS = ".page .section[class*=\"ffc-\"]:not(.ffc-hero), footer .ffc-footer";

const tag = (node: Element, kind: CsRevealKind, index = 0) => {
  const el = node as HTMLElement;
  if (!el.dataset || el.dataset.ffcReveal) return;
  el.dataset.ffcReveal = kind;
  if (index) el.style.setProperty("--ffc-delay", Math.min(index, MAX_STEPS) * STEP_MS + "ms");
};

/** Marks the blocks of one Cornerstone section with how they should come in. Exported for the unit test. */
export const tagSection = (section: Element) => {
  const container = section.querySelector(":scope > .MuiContainer-root") || section;
  const split = section.classList.contains("ffc-split");
  const flip = section.classList.contains("ffc-split-flip");
  let step = 0;
  Array.from(container.children).forEach((block) => {
    if (block.tagName === "STYLE" || block.tagName === "SCRIPT") return;
    const columns = Array.from(block.querySelectorAll(".rowColumn")).filter((c) => !c.parentElement?.closest(".rowColumn"));
    if (!columns.length) { tag(block, "up", step++); return; }
    columns.forEach((col, i) => {
      if (split && columns.length === 2) tag(col, (i === 0) !== flip ? "left" : "right", i);
      else tag(col, "rise", i);
    });
    step = 1;
  });
  // Big photos beside text unveil from the bottom while the column slides in.
  if (split) section.querySelectorAll(".ffc-photo").forEach((p) => tag(p, "image"));
};

/** Starts the motion for the page and keeps it going as the site changes page. Returns a stop function. */
export const startCornerstoneMotion = (doc: Document = document): (() => void) => {
  const win = doc.defaultView;
  if (!win || typeof win.IntersectionObserver === "undefined") return () => {};
  if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
  const html = doc.documentElement;
  html.classList.add("ffc-motion");

  const seen = new WeakSet<Element>();
  const show = (el: Element) => { el.classList.add("ffc-in"); io.unobserve(el); };
  const io = new win.IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) show(e.target); });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  const scan = () => {
    doc.querySelectorAll(SECTIONS).forEach(tagSection);
    const fold = win.innerHeight;
    doc.querySelectorAll("[data-ffc-reveal]").forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      // Already on screen (or above it): show now, without the slide, so nothing blinks out.
      // Columns of one row go together, so a row is never half shown and half sliding in.
      const row = el.closest("div[style*=\"flex-wrap\"]") || el;
      if (row.getBoundingClientRect().top < fold * 0.94) { el.classList.add("ffc-in", "ffc-instant"); return; }
      io.observe(el);
    });
  };

  // The thin progress line along the top.
  const bar = doc.createElement("div");
  bar.className = "ffc-progress";
  bar.setAttribute("aria-hidden", "true");
  doc.body.appendChild(bar);
  let frame = 0;
  const onScroll = () => {
    if (frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      const max = doc.documentElement.scrollHeight - win.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, win.scrollY / max) : 0) + ")";
      html.classList.toggle("ffc-scrolled", win.scrollY > 8);
    });
  };
  win.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Pages change without a reload: tag what's new.
  let pending = 0;
  const mo = new win.MutationObserver(() => {
    if (pending) return;
    pending = win.setTimeout(() => { pending = 0; scan(); }, 60);
  });
  mo.observe(doc.body, { childList: true, subtree: true });
  scan();

  return () => {
    io.disconnect();
    mo.disconnect();
    win.removeEventListener("scroll", onScroll);
    if (pending) win.clearTimeout(pending);
    if (frame) win.cancelAnimationFrame(frame);
    bar.remove();
    html.classList.remove("ffc-motion", "ffc-scrolled");
    // Clear the marks: with ffc-motion gone nothing is hidden, and a fresh start tags the page again.
    doc.querySelectorAll<HTMLElement>("[data-ffc-reveal]").forEach((el) => {
      delete el.dataset.ffcReveal;
      el.style.removeProperty("--ffc-delay");
      el.classList.remove("ffc-in", "ffc-instant");
    });
  };
};
