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

body { font-family: var(--ffc-sans); color: var(--ffc-ink); }
.page h1, .page h2, .page h3, footer h3 { font-family: var(--ffc-serif); font-weight: 600; letter-spacing: 0; }
.page p, .page li { font-family: var(--ffc-sans); }

/* ---- header ---- */
#navbar, #navbar.transparent { background: #fff !important; box-shadow: 0 1px 0 var(--ffc-line) !important; padding: 8px 0; color: var(--ffc-ink); }
#navbar #headerLogo { font-family: var(--ffc-serif); font-weight: 600 !important; color: var(--ffc-ink); font-size: 1.7rem !important; }
#navbar img#headerLogo { max-height: 52px; }
#navbar nav a { font-family: var(--ffc-sans); font-size: 12px !important; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: var(--ffc-ink) !important; }
#navbar nav a:hover, #navbar nav a:focus-visible { color: var(--ffc-green) !important; }
#navbar nav a[href="/give"], #navbar nav a[href="/donate"] { background: var(--ffc-green); color: #fff !important; border-radius: 8px; padding: 11px 20px !important; margin-left: 14px; }
#navbar nav a[href="/give"]:hover, #navbar nav a[href="/donate"]:hover { background: var(--ffc-forest); color: #fff !important; }
#navbar.transparent:not(.light) button, #navbar button { color: var(--ffc-ink); }

/* ---- sections ---- */
.page .section[class*="ffc-"] { padding-top: 88px; padding-bottom: 88px; }
.page .section.ffc-infobar { padding: 26px 0; border-bottom: 1px solid var(--ffc-line); min-height: 0; }
.page .section.ffc-verse { padding: 64px 0; }
.page .section.ffc-connect, .page .section.ffc-giveband { padding: 64px 0; }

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
.ffc-head { margin-bottom: 36px; }
.ffc-head p:first-child { font-size: 12px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: var(--ffc-leaf); margin: 0 0 10px; }
.ffc-head h1, .ffc-head h2 { font-size: clamp(34px, 4vw, 50px); line-height: 1.08; color: var(--ffc-forest); margin: 0; }
.ffc-head h1::after, .ffc-head h2::after { content: ""; display: block; width: 56px; height: 2px; background: var(--ffc-gold); margin: 18px 0 0; }
.ffc-head.ffc-center h1::after, .ffc-head.ffc-center h2::after { margin-left: auto; margin-right: auto; }
.ffc-head p:not(:first-child) { color: var(--ffc-muted); font-size: 17px; line-height: 1.7; max-width: 40em; margin: 18px 0 0; }
.ffc-head.ffc-center p:not(:first-child) { margin-left: auto; margin-right: auto; }
.sectionDark .ffc-head h2 { color: #fff; }
.sectionDark .ffc-head p:first-child { color: var(--ffc-leaf-light); }

/* ---- buttons ---- */
.ffc-btns { margin-top: 26px; }
.ffc-btns .MuiButton-root { border-radius: 8px; padding: 13px 24px; font-family: var(--ffc-sans); font-size: 13px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; box-shadow: none; line-height: 1.2; }
.ffc-btns .MuiButton-root::after { content: "\\2192"; margin-left: 10px; letter-spacing: 0; }
.ffc-btns .MuiButton-root:hover { box-shadow: none; }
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
.ffc-card { margin-bottom: 24px; }
.ffc-card > div { background: #fff; border: 1px solid var(--ffc-line); border-radius: 16px; padding: 28px !important; height: 100%; overflow: hidden; box-shadow: 0 1px 2px rgba(15, 36, 28, .05), 0 10px 28px rgba(15, 36, 28, .06); }
.ffc-card .ffc-photo { margin: -28px -28px 22px; }
.ffc-card .ffc-photo img, .ffc-photo img { width: 100%; display: block; object-fit: cover; }
.ffc-card .ffc-photo img { aspect-ratio: 16 / 10; }
.ffc-split .ffc-photo img { aspect-ratio: 4 / 3; border-radius: 16px; box-shadow: 0 18px 40px rgba(15, 36, 28, .16); }
.ffc-card h3 { font-size: 26px; line-height: 1.15; color: var(--ffc-forest); margin: 0 0 8px; }
.ffc-card p { color: var(--ffc-muted); font-size: 15.5px; line-height: 1.65; margin: 0 0 6px; }
.ffc-card p:first-child:not(:only-child) { font-size: 11px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ffc-leaf); margin-bottom: 8px; }
.ffc-icon.ffc-card .iconFeature { text-align: left !important; }
.ffc-icon.ffc-card .iconFeature > .MuiIcon-root { margin-bottom: 18px; }
.ffc-icon.ffc-card .iconFeature h3 { font-size: 24px; margin: 0 0 6px !important; }
.ffc-leader p:nth-of-type(1) { font-size: 11px; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ffc-leaf); }
.ffc-hcard .ffc-photo { margin: -28px 0 -28px -28px; height: calc(100% + 56px); }
.ffc-hcard .ffc-photo img { height: 100%; min-height: 240px; aspect-ratio: auto; }
.ffc-hcard .ffc-btns { margin-top: 16px; }

/* ---- pillar cards (photo with dark caption) ---- */
.ffc-pillar { margin-bottom: 24px; }
.ffc-pillar > div { position: relative; padding: 0 !important; border-radius: 16px; overflow: hidden; height: 100%; min-height: 400px; }
.ffc-pillar .ffc-photo { position: absolute !important; inset: 0; z-index: 0 !important; }
.ffc-pillar .ffc-photo > div { height: 100%; }
.ffc-pillar .ffc-photo img { width: 100%; height: 100%; object-fit: cover; }
.ffc-pillar .ffc-pillar-text { position: absolute !important; z-index: 1 !important; left: 0; right: 0; bottom: 0; padding: 90px 28px 28px; background: linear-gradient(180deg, rgba(12, 26, 36, 0) 0%, rgba(12, 26, 36, .9) 62%); }
.ffc-pillar .ffc-pillar-text p:first-child { font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--ffc-leaf-light); margin: 0 0 6px; }
.ffc-pillar .ffc-pillar-text h3 { color: #fff !important; font-size: 30px; margin: 0 0 6px; }
.ffc-pillar .ffc-pillar-text p { color: rgba(255, 255, 255, .85); font-size: 15px; line-height: 1.55; margin: 0; }

/* ---- service times ---- */
.ffc-times > div { background: var(--ffc-forest) !important; border: 0; color: #fff; }
.ffc-times h3 { color: #fff !important; }
.ffc-times-text p:first-child { font-size: 11px; font-weight: 600; letter-spacing: .26em; text-transform: uppercase; color: var(--ffc-leaf-light) !important; }
.ffc-times-text h3 { color: #fff; font-size: 34px; margin-bottom: 16px; }
.ffc-times-text p { color: rgba(255, 255, 255, .88) !important; font-size: 16px; padding: 10px 0; border-bottom: 1px solid rgba(255, 255, 255, .12); margin: 0 !important; }
.ffc-times-text p:last-child { border-bottom: 0; }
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
.ffc-connect-text p { color: rgba(255, 255, 255, .82); font-size: 17px; line-height: 1.6; margin: 0; max-width: 34em; }
.ffc-connect .ffc-btns, .ffc-giveband .ffc-btns { margin-top: 0; }
@media (min-width: 900px) { .ffc-connect .ffc-btns > div, .ffc-giveband .ffc-btns > div { justify-content: flex-end !important; } .ffc-connect .ffc-btns, .ffc-giveband .ffc-btns { text-align: right; } }

/* ---- FAQ ---- */
.ffc-faq-card > div { padding: 12px 28px !important; }
.ffc-faq .MuiAccordion-root { box-shadow: none; border-bottom: 1px solid var(--ffc-line); background: transparent; }
.ffc-faq .MuiAccordion-root:last-child { border-bottom: 0; }
.ffc-faq .MuiAccordionSummary-content h6, .ffc-faq h6 { font-family: var(--ffc-serif); font-size: 22px; font-weight: 600; color: var(--ffc-forest); }

/* ---- social media ---- */
.ffc-social { margin-top: 22px; }
.ffc-social > div, .ffc-social > div > div { justify-content: flex-start !important; text-align: left !important; }
.ffc-social-footer { margin-top: 18px; }
.ffc-fbfeed iframe { border-radius: 16px; background: #fff !important; box-shadow: 0 1px 2px rgba(15, 36, 28, .05), 0 10px 28px rgba(15, 36, 28, .08); max-width: 500px; margin-left: auto; display: block; }
.ffc-follow .ffc-photo img { aspect-ratio: 4 / 3; border-radius: 16px; }
.ffc-fbplaceholder > div { min-height: 360px; display: flex; flex-direction: column; justify-content: center; background: var(--ffc-mint) !important; border-style: dashed !important; border-color: #b9d3c0 !important; }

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
  .page .section[class*="ffc-"] { padding-top: 60px; padding-bottom: 60px; }
  .page .ffc-hero { min-height: 560px; }
  .page .ffc-hero.ffc-pagehero { min-height: 380px; }
  .page .ffc-hero.sectionFirst { padding-top: 130px; }
  .ffc-hcard .ffc-photo { margin: -28px -28px 20px; height: auto; }
  .ffc-hcard .ffc-photo img { min-height: 0; aspect-ratio: 16 / 10; }
  .ffc-pillar > div { min-height: 340px; }
  .ffc-step { margin-bottom: 18px; }
}
`;
