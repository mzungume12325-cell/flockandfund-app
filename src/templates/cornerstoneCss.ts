// GENERATED from templates/site in the Flock & Fund repo by sync.mjs. Do not edit here.
export const CORNERSTONE_CSS = `/* Flock & Fund: the Cornerstone website look (Figma page 160:29). Loaded by the member site's Theme.tsx when the
   site's palette says template "cornerstone". Copied into B1App by templates/site/sync.mjs: edit it here.
   Colours follow the church's palette where it has one (accent, darkAccent, dark, lightAccent). */
:root {
  --ffc-green: var(--accent, #2d5e3a);
  --ffc-forest: var(--darkAccent, #1b3a28);
  --ffc-deep: var(--dark, #0f241c);
  --ffc-mint: var(--lightAccent, #e8f2ea);
  --ffc-leaf: #3d9a5c;
  --ffc-leaf-light: #8fd3a5;
  --ffc-gold: #c9a227;
  --ffc-ink: #16241c;
  --ffc-muted: #5c6b63;
  --ffc-line: #e1e9e3;
  --ffc-serif: "Cormorant Garamond", Georgia, serif;
  --ffc-sans: "Outfit", system-ui, sans-serif;
  --ffc-script: "Great Vibes", cursive;
}

body { font-family: var(--ffc-sans); color: var(--ffc-ink); -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
.page h1, .page h2, .page h3, footer h3 { font-family: var(--ffc-serif); font-weight: 600; letter-spacing: 0; }
.page p, .page li { font-family: var(--ffc-sans); }
.page h1, .page h2, .page h3 { text-wrap: balance; }
.page p { text-wrap: pretty; }
.page img { -webkit-user-drag: none; }

/* ---- header ---- */
#navbar, #navbar.transparent { background: #fff !important; box-shadow: 0 1px 0 var(--ffc-line) !important; padding: 8px 0; color: var(--ffc-ink); }
#navbar, #navbar.transparent { transition: box-shadow .3s ease, padding .3s ease; }
html.ffc-scrolled #navbar { box-shadow: 0 1px 0 var(--ffc-line), 0 8px 24px rgba(15, 36, 28, .07) !important; }
#navbar #headerLogo { font-family: var(--ffc-serif); font-weight: 600 !important; color: var(--ffc-ink); font-size: 1.6rem !important; line-height: 1.1; white-space: nowrap; width: auto !important; letter-spacing: -.005em; }
#navbar img#headerLogo { max-height: 52px; }
#navbar > .MuiContainer-root { display: flex; align-items: center; min-height: 64px; height: auto !important; }
#navbar > .MuiContainer-root > .MuiStack-root { width: 100%; }
#navbar nav a { font-family: var(--ffc-sans); font-size: 12px !important; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: var(--ffc-ink) !important; }
#navbar nav a { transition: color .2s ease, background-color .2s ease; }
#navbar nav a:hover, #navbar nav a:focus-visible { color: var(--ffc-green) !important; }
#navbar #loginButton { background: transparent; border: 1px solid var(--ffc-line); height: 34px; font-family: var(--ffc-sans); font-size: 11px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: var(--ffc-ink); margin-left: 6px; }
#navbar #loginButton:hover { border-color: var(--ffc-green); color: var(--ffc-green); background: transparent; }
#navbar #loginButton .MuiChip-icon { font-size: 16px; color: inherit; }
#navbar nav a[href="/give"], #navbar nav a[href="/donate"] { background: var(--ffc-green); color: #fff !important; border-radius: 8px; padding: 11px 20px !important; margin-left: 14px; }
#navbar nav a[href="/give"]:hover, #navbar nav a[href="/donate"]:hover { background: var(--ffc-forest); color: #fff !important; }
#navbar.transparent:not(.light) button, #navbar button { color: var(--ffc-ink); }

/* ---- sections ---- */
.page .section[class*="ffc-"] { padding-top: 104px; padding-bottom: 104px; }

/* ---- columns: even gutters that line up with the page edges (the builder leaves 12px and a ragged right edge) ---- */
.section[class*="ffc-"] [id^="el-"] > div[style*="flex-wrap"] { column-gap: 32px; row-gap: 28px; }
.section[class*="ffc-"] .rowColumn { margin-right: 0 !important; }
@media (min-width: 768px) {
  .section[class*="ffc-"] [id^="el-"] > div[style*="flex-wrap"] { flex-wrap: nowrap !important; }
  .section[class*="ffc-"] .rowColumn { flex: 0 1 auto; min-width: 0; }
  .section.ffc-split [id^="el-"] > div[style*="flex-wrap"], .section.ffc-connect [id^="el-"] > div[style*="flex-wrap"], .section.ffc-giveband [id^="el-"] > div[style*="flex-wrap"] { align-items: center; column-gap: 64px; }
  .section.ffc-hero [id^="el-"] > div[style*="flex-wrap"] { column-gap: 0; }
}
@media (max-width: 767.98px) { .section[class*="ffc-"] .rowColumn { width: 100% !important; } .section.ffc-infobar [id^="el-"] > div[style*="flex-wrap"] { row-gap: 10px; } }
.section[class*="ffc-"] .rowColumn > div { height: 100%; }
.page .section.ffc-infobar { padding: 26px 0; border-bottom: 1px solid var(--ffc-line); min-height: 0; }
.page .section.ffc-verse { padding: 64px 0; }
.page .section.ffc-connect, .page .section.ffc-giveband { padding: 80px 0; }

/* ---- photo heroes ---- */
.page .ffc-hero { display: flex; align-items: center; min-height: 640px; }
.page .ffc-hero.ffc-pagehero { min-height: 460px; }
.page .ffc-hero > .MuiContainer-root { width: 100%; position: relative; z-index: 1; }
.page .ffc-hero.sectionFirst { padding-top: 170px; }
.ffc-hero-text h1 { color: #fff; font-size: clamp(44px, 6vw, 78px); line-height: 1.04; margin: .08em 0 .28em; }
.ffc-hero-text p { color: rgba(255, 255, 255, .9); font-size: 18px; line-height: 1.6; max-width: 34em; margin: 0 0 8px; }
.ffc-hero-text p:first-child { font-size: 12px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: var(--ffc-leaf-light); margin: 0; }
.ffc-hero-home .ffc-hero-text p:first-child { font-family: var(--ffc-script); font-size: clamp(42px, 5vw, 64px); font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--ffc-gold); line-height: 1; }
.ffc-hero-home .ffc-hero-text p:nth-of-type(2) { font-size: 12px; font-weight: 600; letter-spacing: .32em; text-transform: uppercase; color: var(--ffc-leaf-light); margin-bottom: 18px; }

/* ---- kicker + heading ---- */
.ffc-head { margin-bottom: 48px; }
.ffc-head p:first-child { font-size: 12px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: var(--ffc-leaf); margin: 0 0 10px; }
.ffc-head h1, .ffc-head h2 { font-size: clamp(34px, 4vw, 52px); line-height: 1.06; letter-spacing: -.01em; color: var(--ffc-forest); margin: 0; }
.ffc-head h1::after, .ffc-head h2::after { content: ""; display: block; width: 56px; height: 2px; background: var(--ffc-gold); margin: 18px 0 0; }
.ffc-head.ffc-center h1::after, .ffc-head.ffc-center h2::after { margin-left: auto; margin-right: auto; }
.ffc-head p:not(:first-child) { color: var(--ffc-muted); font-size: 17px; line-height: 1.75; max-width: 38em; margin: 20px 0 0; }
.ffc-head.ffc-center p:not(:first-child) { margin-left: auto; margin-right: auto; }
.sectionDark .ffc-head h2 { color: #fff; }
.sectionDark .ffc-head p:first-child { color: var(--ffc-leaf-light); }

/* ---- buttons ---- */
.ffc-btns { margin-top: 26px; }
.ffc-btns .MuiButton-root { border-radius: 8px; padding: 13px 24px; font-family: var(--ffc-sans); font-size: 13px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; box-shadow: none; line-height: 1.2; }
.ffc-btns .MuiButton-root { transition: background-color .25s ease, border-color .25s ease, transform .25s ease, box-shadow .25s ease; }
.ffc-btns .MuiButton-root::after { content: "\\2192"; margin-left: 10px; letter-spacing: 0; display: inline-block; transition: transform .25s ease; }
.ffc-btns .MuiButton-root:hover { box-shadow: 0 8px 20px rgba(15, 36, 28, .14); transform: translateY(-1px); }
.ffc-btns .MuiButton-outlined:hover { box-shadow: none; }
.ffc-btns .MuiButton-root:hover::after { transform: translateX(3px); }
.ffc-btns .MuiButton-root:focus-visible { outline: 2px solid var(--ffc-gold); outline-offset: 3px; }
.ffc-btns-gold .MuiButton-contained { background: var(--ffc-gold); color: var(--ffc-ink); }
.ffc-btns-gold .MuiButton-contained:hover { background: #b8921f; }
.ffc-btns-gold .MuiButton-outlined, .ffc-btns-leaf .MuiButton-outlined { border: 1.5px solid rgba(255, 255, 255, .85); color: #fff; }
.ffc-btns-gold .MuiButton-outlined:hover, .ffc-btns-leaf .MuiButton-outlined:hover { background: rgba(255, 255, 255, .1); border-color: #fff; }
.ffc-btns-green .MuiButton-contained { background: var(--ffc-green); color: #fff; }
.ffc-btns-green .MuiButton-contained:hover { background: var(--ffc-forest); }
.ffc-btns-green .MuiButton-outlined { border: 1.5px solid var(--ffc-green); color: var(--ffc-green); }
.ffc-btns-leaf .MuiButton-contained { background: var(--ffc-leaf); color: #fff; }
.ffc-btns-leaf .MuiButton-contained:hover { background: #348550; }

/* ---- info bar ---- */
.ffc-infobar .iconFeature { display: grid; grid-template-columns: 46px 1fr; column-gap: 14px; align-items: center; text-align: left !important; padding: 6px 0; }
.ffc-infobar .iconFeature > .MuiIcon-root, .ffc-icon .iconFeature > .MuiIcon-root { grid-row: span 2; width: 46px !important; height: 46px !important; border-radius: 50%; background: var(--ffc-mint); color: var(--ffc-green) !important; display: flex; align-items: center; justify-content: center; font-size: 22px !important; }
.ffc-infobar .iconFeature h3 { font-family: var(--ffc-sans); font-size: 11px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ffc-muted); margin: 0 !important; }
.ffc-infobar .iconFeature p { margin: 0; font-weight: 600; font-size: 15px; color: var(--ffc-ink); }
.ffc-infobar .iconFeature a { color: var(--ffc-green); }

/* ---- cards ---- */
.ffc-card { margin-bottom: 28px; height: calc(100% - 28px); }
.ffc-card:last-child { margin-bottom: 0; height: 100%; }
.ffc-icon.ffc-card { height: auto; }
@media (min-width: 768px) { .ffc-icon.ffc-card > div { min-height: 188px; } }
.ffc-card > div > :last-child p:last-child, .ffc-card .iconFeature p:last-child { margin-bottom: 0; }
.ffc-card > div { background: #fff; border: 1px solid var(--ffc-line); border-radius: 18px; padding: 32px !important; height: 100%; overflow: hidden; box-shadow: 0 1px 2px rgba(15, 36, 28, .04), 0 12px 32px rgba(15, 36, 28, .06); transition: transform .45s cubic-bezier(.2, .65, .3, 1), box-shadow .45s ease; }
.ffc-card:not(.ffc-times):not(.ffc-faq-card):not(.ffc-fbplaceholder):hover > div { transform: translateY(-4px); box-shadow: 0 2px 4px rgba(15, 36, 28, .04), 0 22px 44px rgba(15, 36, 28, .1); }
.ffc-card .ffc-photo { overflow: hidden; }
.ffc-card .ffc-photo img, .ffc-pillar .ffc-photo img { transition: transform 1.1s cubic-bezier(.2, .65, .3, 1); }
.ffc-card:hover .ffc-photo img, .ffc-pillar:hover .ffc-photo img { transform: scale(1.045); }
.ffc-card .ffc-photo { margin: -32px -32px 24px; }
.ffc-card .ffc-photo img, .ffc-photo img { width: 100%; display: block; object-fit: cover; }
.ffc-card .ffc-photo img { aspect-ratio: 16 / 10; }
.ffc-split .ffc-photo { border-radius: 18px; overflow: hidden; box-shadow: 0 22px 48px rgba(15, 36, 28, .16); --ffc-radius: 18px; }
.ffc-split .ffc-photo img { aspect-ratio: 4 / 3; }
.ffc-card h3 { font-size: 26px; line-height: 1.15; color: var(--ffc-forest); margin: 0 0 8px; }
.ffc-card p { color: var(--ffc-muted); font-size: 15.5px; line-height: 1.7; margin: 0 0 6px; }
.ffc-card p:first-child:not(:only-child) { font-size: 11px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ffc-leaf); margin-bottom: 8px; }
.ffc-icon.ffc-card .iconFeature { text-align: left !important; }
.ffc-icon.ffc-card .iconFeature > .MuiIcon-root { margin-bottom: 18px; }
.ffc-icon.ffc-card .iconFeature h3 { font-size: 24px; margin: 0 0 6px !important; }
.ffc-leader p:nth-of-type(1) { font-size: 11px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ffc-leaf); }
.ffc-hcard .ffc-photo { margin: -32px 0 -32px -32px; height: calc(100% + 64px); }
.ffc-hcard .ffc-photo img { height: 100%; min-height: 240px; aspect-ratio: auto; }
.ffc-hcard .ffc-btns { margin-top: 16px; }

/* ---- pillar cards (photo with dark caption) ---- */
.ffc-pillar { height: 100%; }
.ffc-pillar > div { position: relative; padding: 0 !important; border-radius: 18px; overflow: hidden; height: 100%; min-height: 440px; box-shadow: 0 14px 36px rgba(15, 36, 28, .14); }
.ffc-pillar .ffc-photo { position: absolute !important; inset: 0; z-index: 0 !important; }
.ffc-pillar .ffc-photo > div { height: 100%; }
.ffc-pillar .ffc-photo img { width: 100%; height: 100%; object-fit: cover; }
.ffc-pillar .ffc-pillar-text { position: absolute !important; z-index: 1 !important; left: 0; right: 0; bottom: 0; padding: 110px 30px 30px; background: linear-gradient(180deg, rgba(12, 26, 36, 0) 0%, rgba(12, 26, 36, .9) 62%); }
.ffc-pillar .ffc-pillar-text p:first-child { font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--ffc-leaf-light); margin: 0 0 6px; }
.ffc-pillar .ffc-pillar-text h3 { color: #fff !important; font-size: 30px; margin: 0 0 6px; }
.ffc-pillar .ffc-pillar-text p { color: rgba(255, 255, 255, .85); font-size: 15px; line-height: 1.55; margin: 0; }

/* ---- service times ---- */
.ffc-times > div { background: var(--ffc-forest) !important; border: 0; color: #fff; }
.ffc-times h3 { color: #fff !important; }
.ffc-times-text p:first-child { font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--ffc-leaf-light) !important; }
.ffc-times-text h3 { color: #fff; font-size: 34px; margin-bottom: 16px; }
.ffc-times-text p { color: rgba(255, 255, 255, .88) !important; font-size: 16px; padding: 10px 0; border-bottom: 1px solid rgba(255, 255, 255, .12); margin: 0 !important; }
.ffc-times-text p:last-child, .ffc-times-text p:first-child { border-bottom: 0; }
.ffc-times-text p:first-child { padding: 0 0 4px; }
.ffc-times-text strong { color: #fff; display: inline-block; min-width: 9em; font-weight: 600; }

/* ---- verse ---- */
.ffc-verse-text p:first-child { font-family: var(--ffc-serif); font-style: italic; font-weight: 600; font-size: clamp(26px, 3vw, 38px); line-height: 1.3; color: var(--ffc-forest); max-width: 24em; margin: 0 auto 14px; }
.ffc-verse-text p:last-child { font-size: 12px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: var(--ffc-leaf); margin: 0; }

/* ---- numbered steps ---- */
.ffc-step p:first-child { font-family: var(--ffc-serif); font-size: 44px; font-weight: 600; color: var(--ffc-gold); line-height: 1; margin: 0 0 8px; }
.ffc-step h3 { font-size: 26px; color: var(--ffc-forest); margin: 0 0 6px; }
.ffc-step p { color: var(--ffc-muted); font-size: 15.5px; line-height: 1.6; }

/* ---- chips ---- */
.ffc-chips p { display: inline-block; font-size: 12px; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; color: var(--ffc-green); background: var(--ffc-mint); border-radius: 999px; padding: 9px 16px; margin-top: 8px; }

/* ---- connect band / give band ---- */
.ffc-connect .MuiGrid-root, .ffc-giveband .MuiGrid-root { align-items: center; }
.ffc-connect-text p:first-child { font-family: var(--ffc-serif); font-weight: 600; font-size: clamp(30px, 3.4vw, 42px); line-height: 1.1; color: #fff; margin: 0 0 10px; }
.ffc-connect-text p { color: rgba(255, 255, 255, .82); font-size: 17px; line-height: 1.65; margin: 0; max-width: 34em; }
.page .section.ffc-connect, .page .section.ffc-giveband { background-image: radial-gradient(1200px 400px at 85% 120%, rgba(201, 162, 39, .12), transparent 60%); }
.ffc-connect .ffc-btns, .ffc-giveband .ffc-btns { margin-top: 0; }
@media (min-width: 900px) { .ffc-connect .ffc-btns > div, .ffc-giveband .ffc-btns > div { justify-content: flex-end !important; } .ffc-connect .ffc-btns, .ffc-giveband .ffc-btns { text-align: right; } }

/* ---- FAQ ---- */
.ffc-faq-card > div { padding: 12px 28px !important; }
.ffc-faq .MuiAccordion-root { box-shadow: none; border-bottom: 1px solid var(--ffc-line); background: transparent; }
.ffc-faq .MuiAccordion-root:last-child { border-bottom: 0; }
.ffc-faq .MuiAccordionSummary-content h6, .ffc-faq h6 { font-family: var(--ffc-serif); font-size: 22px; font-weight: 600; color: var(--ffc-forest); }

/* ---- sermons ---- */
.ffc-sermons .sermonGrid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px; padding: 0 0 12px; }
.ffc-sermons .sermonThumb { border-radius: 14px; overflow: hidden; box-shadow: 0 12px 30px rgba(15, 36, 28, .12); }
.ffc-sermons .sermonThumb img { display: block; transition: transform 1.1s cubic-bezier(.2, .65, .3, 1); }
.ffc-sermons .sermonCard:hover .sermonThumb img { transform: scale(1.045); }
.ffc-sermons .sermonCardTitle { font-family: var(--ffc-serif); font-size: 23px; font-weight: 600; line-height: 1.2; color: var(--ffc-forest); margin: 16px 0 4px; }
.ffc-sermons .sermonCardDate { font-size: 11px; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; color: var(--ffc-leaf); }
@media (max-width: 767.98px) { .ffc-sermons .sermonGrid { grid-template-columns: 1fr; } }

/* ---- social media ---- */
.ffc-social { margin-top: 22px; }
.ffc-social > div, .ffc-social > div > div { justify-content: flex-start !important; text-align: left !important; }
.ffc-social-footer { margin-top: 18px; }
.ffc-fbfeed iframe { border-radius: 16px; background: #fff !important; box-shadow: 0 1px 2px rgba(15, 36, 28, .05), 0 10px 28px rgba(15, 36, 28, .08); max-width: 500px; margin-left: auto; display: block; }
.ffc-follow .ffc-photo img { aspect-ratio: 4 / 3; border-radius: 16px; }
.ffc-fbplaceholder > div { min-height: 300px; display: flex; flex-direction: column; justify-content: center; background: var(--ffc-mint) !important; border-style: dashed !important; border-color: #b9d3c0 !important; }

/* ---- footer ---- */
footer .ffc-footer { padding: 72px 0 28px; }
footer .ffc-footer h3 { font-family: var(--ffc-serif) !important; font-weight: 600; color: #fff; font-size: 30px; margin: 0 0 12px; }
footer .ffc-footer p { color: rgba(255, 255, 255, .72); font-size: 15px; line-height: 1.8; margin: 0 0 10px; }
footer .ffc-footer p:first-child:not(:only-child) { font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--ffc-leaf-light); margin-bottom: 12px; }
footer .ffc-footer a { color: rgba(255, 255, 255, .86); text-decoration: none; }
footer .ffc-footer a:hover { color: var(--ffc-gold); }
footer .ffc-footer .ffc-copyright { border-top: 1px solid rgba(255, 255, 255, .12); margin-top: 40px; padding-top: 22px; }
footer .ffc-footer .ffc-copyright p { font-size: 13px; margin: 0; color: rgba(255, 255, 255, .55); }

/* ---- phones ---- */
@media (max-width: 899px) {
  .page .section[class*="ffc-"] { padding-top: 72px; padding-bottom: 72px; }
  .ffc-head { margin-bottom: 36px; }
  #navbar #headerLogo { font-size: 1.35rem !important; }
  .page .ffc-hero { min-height: 560px; }
  .page .ffc-hero.ffc-pagehero { min-height: 380px; }
  .page .ffc-hero.sectionFirst { padding-top: 130px; }
  .ffc-hcard .ffc-photo { margin: -32px -32px 22px; height: auto; }
  .ffc-card > div { padding: 26px !important; }
  .ffc-card .ffc-photo { margin: -26px -26px 20px; }
  .ffc-hcard .ffc-photo img { min-height: 0; aspect-ratio: 16 / 10; }
  .ffc-pillar > div { min-height: 340px; }
  .ffc-step { margin-bottom: 18px; }
}

/* ---- motion (cornerstoneMotion.ts tags the blocks; nothing is hidden unless that script has run) ---- */
@media (prefers-reduced-motion: no-preference) {
  @keyframes ffc-hero-in { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
  .ffc-hero-text > * > * { animation: ffc-hero-in 1s cubic-bezier(.2, .65, .3, 1) both; }
  .ffc-hero-text > * > :nth-child(2) { animation-delay: .12s; }
  .ffc-hero-text > * > :nth-child(3) { animation-delay: .24s; }
  .ffc-hero-text > * > :nth-child(n+4) { animation-delay: .36s; }
  .ffc-hero .ffc-btns { animation: ffc-hero-in 1s cubic-bezier(.2, .65, .3, 1) .48s both; }

  html.ffc-motion [data-ffc-reveal] { opacity: 0; will-change: opacity, transform; }
  html.ffc-motion [data-ffc-reveal="up"] { transform: translateY(28px); }
  html.ffc-motion [data-ffc-reveal="rise"] { transform: translateY(44px) scale(.97); }
  html.ffc-motion [data-ffc-reveal="left"] { transform: translateX(-56px); }
  html.ffc-motion [data-ffc-reveal="right"] { transform: translateX(56px); }
  html.ffc-motion [data-ffc-reveal="image"] { opacity: 1; clip-path: inset(100% 0 0 0 round var(--ffc-radius, 0px)); }
  html.ffc-motion [data-ffc-reveal="image"] img { transform: scale(1.14); }
  /* The easing sits on the shown state only, so tagging hides a block at once and only the coming-in is animated. */
  html.ffc-motion [data-ffc-reveal].ffc-in { opacity: 1; transform: none; will-change: auto; transition: opacity .8s cubic-bezier(.2, .65, .3, 1), transform .95s cubic-bezier(.2, .65, .3, 1), clip-path 1.15s cubic-bezier(.65, 0, .35, 1); transition-delay: var(--ffc-delay, 0s); }
  html.ffc-motion [data-ffc-reveal="image"].ffc-in { clip-path: inset(0 0 0 0 round var(--ffc-radius, 0px)); }
  html.ffc-motion [data-ffc-reveal="image"].ffc-in img { transform: none; transition: transform 1.6s cubic-bezier(.2, .65, .3, 1) var(--ffc-delay, 0s); }
  html.ffc-motion [data-ffc-reveal].ffc-instant, html.ffc-motion [data-ffc-reveal].ffc-instant img { transition: none; }

  .ffc-progress { position: fixed; top: 0; left: 0; right: 0; height: 3px; z-index: 1400; pointer-events: none; transform-origin: 0 50%; transform: scaleX(0); background: linear-gradient(90deg, var(--ffc-leaf), var(--ffc-gold)); }
}
@media (prefers-reduced-motion: reduce) { .ffc-progress { display: none; } }
`;
