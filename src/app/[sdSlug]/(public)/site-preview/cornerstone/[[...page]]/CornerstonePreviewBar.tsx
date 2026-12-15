"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

// The dark bar above the Cornerstone preview: page tabs, computer/phone switch and the way back (Figma 172:1130).
// Strings are English like the rest of the website templates' sample text.

interface Props { current: string; pages: { key: string; label: string; href: string }[]; adminRoot: string; query: string }

const BAR = 60;

export function CornerstonePreviewBar(props: Props) {
  const pathname = usePathname();
  const [device, setDevice] = React.useState<"desktop" | "phone">("desktop");
  const admin = props.adminRoot.replace(/\/$/, "");

  React.useEffect(() => {
    document.documentElement.style.setProperty("--announcement-bar-height", BAR + "px");
    return () => { document.documentElement.style.removeProperty("--announcement-bar-height"); };
  }, []);

  return (
    <>
      <style>{`
        .ffc-pbar { position: fixed; top: 0; left: 0; right: 0; height: ${BAR}px; z-index: 1300; background: #0c1a24; color: #fff; display: flex; align-items: center; gap: 16px; padding: 0 20px; font-family: "Outfit", system-ui, sans-serif; box-shadow: 0 1px 0 rgba(255,255,255,.08); }
        .ffc-pbar a, .ffc-pbar button { font: inherit; }
        .ffc-pbar-title { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; white-space: nowrap; }
        .ffc-pbar-title span { color: rgba(255,255,255,.6); font-weight: 400; }
        .ffc-pbar-tabs { display: flex; gap: 2px; background: rgba(255,255,255,.07); border-radius: 10px; padding: 3px; overflow-x: auto; margin: 0 auto; scrollbar-width: none; }
        .ffc-pbar-tabs a { color: rgba(255,255,255,.75); text-decoration: none; font-size: 14px; padding: 7px 12px; border-radius: 7px; white-space: nowrap; }
        .ffc-pbar-tabs a:hover { color: #fff; }
        .ffc-pbar-tabs a[aria-current="page"] { background: rgba(255,255,255,.16); color: #fff; font-weight: 600; }
        .ffc-pbar-device { display: flex; background: rgba(255,255,255,.07); border-radius: 10px; padding: 3px; }
        .ffc-pbar-device button { background: none; border: 0; color: rgba(255,255,255,.7); padding: 6px 10px; border-radius: 7px; cursor: pointer; font-size: 13px; min-height: 34px; }
        .ffc-pbar-device button[aria-pressed="true"] { background: rgba(255,255,255,.16); color: #fff; font-weight: 600; }
        .ffc-pbar-actions { display: flex; gap: 10px; white-space: nowrap; }
        .ffc-pbar-actions a { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; }
        .ffc-pbar-back { color: #fff; border: 1px solid rgba(255,255,255,.35); }
        .ffc-pbar-use { background: #2f5aa8; color: #fff; }
        .ffc-pbar-use:hover { background: #274b8c; }
        .ffc-pnote { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 1300; background: rgba(12,26,36,.94); color: #fff; font: 14px "Outfit", system-ui, sans-serif; padding: 10px 18px; border-radius: 999px; box-shadow: 0 8px 24px rgba(0,0,0,.25); max-width: calc(100vw - 32px); text-align: center; }
        .ffc-preview-site { padding-top: ${BAR}px; }
        .ffc-pphone { position: fixed; top: ${BAR}px; left: 0; right: 0; bottom: 0; z-index: 1250; background: #e7ece9; display: flex; justify-content: center; align-items: flex-start; padding: 24px 12px; overflow: auto; }
        .ffc-pphone iframe { width: 390px; height: min(844px, calc(100vh - ${BAR + 48}px)); border: 10px solid #0c1a24; border-radius: 40px; background: #fff; box-shadow: 0 20px 50px rgba(12,26,36,.3); }
        @media (max-width: 1100px) { .ffc-pbar-title span, .ffc-pbar-device { display: none; } }
        @media (max-width: 760px) { .ffc-pbar { gap: 10px; padding: 0 10px; } .ffc-pbar-title, .ffc-pbar-back { display: none !important; } .ffc-pbar-tabs { margin: 0; } }
      `}</style>
      <div className="ffc-pbar" role="region" aria-label="Website preview" data-testid="preview-bar">
        <div className="ffc-pbar-title">Preview <span>· Cornerstone</span></div>
        <nav className="ffc-pbar-tabs" aria-label="Preview pages">
          {props.pages.map(p => <Link key={p.key} href={p.href} aria-current={p.key === props.current ? "page" : undefined} data-testid={"preview-tab-" + p.key}>{p.label}</Link>)}
        </nav>
        <div className="ffc-pbar-device" role="group" aria-label="Screen size">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} data-testid="preview-desktop">Computer</button>
          <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} data-testid="preview-phone">Phone</button>
        </div>
        {admin && (
          <div className="ffc-pbar-actions">
            <a className="ffc-pbar-back" href={admin + "/site/pages"} data-testid="preview-back">Back to templates</a>
            <a className="ffc-pbar-use" href={admin + "/site/pages?template=cornerstone"} data-testid="preview-use">Use this template</a>
          </div>
        )}
      </div>
      {device === "phone" && (
        <div className="ffc-pphone" data-testid="preview-phone-frame">
          <iframe title="Phone preview" src={pathname + (props.query ? props.query + "&" : "?") + "frame=1"} />
        </div>
      )}
      <div className="ffc-pnote" role="note">Nothing is saved until you choose Use this template. You can change every word and photo afterwards.</div>
    </>
  );
}
