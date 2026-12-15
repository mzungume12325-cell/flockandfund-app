import "material-icons/iconfont/filled.css";
import type { Metadata, Viewport } from "next";
import { Source_Serif_4 } from "next/font/google";
import { ConfigHelper, EnvironmentHelper } from "@/helpers";
import { isValidHex, mix } from "@/helpers/colorTints";
import Script from "next/script";
import { headers } from "next/headers";
import { PwaRegister } from "./PwaRegister";
import { MobileClientLayout } from "./MobileClientLayout";
import { MobileKeepAlive } from "./components/MobileKeepAlive";
import { loadChurchAppearance } from "./loadChurchAppearance";
import { ChurchDateLocale } from "@/components/ChurchDateLocale";
import { DateHelper } from "@churchapps/helpers";

type LayoutParams = Promise<{ sdSlug: string }>;

// The same choice MobileThemeProvider makes (localStorage b1mobile.theme, else prefers-color-scheme), made before the first paint.
const BOOT_THEME_SCRIPT = "(function(){try{var m=null;try{m=localStorage.getItem('b1mobile.theme')}catch(e){}"
  + "if(m!=='light'&&m!=='dark')m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';"
  + "document.documentElement.setAttribute('data-mobile-theme',m)}catch(e){}})();";

type BootTheme = { light?: { background?: string }; dark?: { background?: string } };

// The page background of each mode as the theme will draw it: the church's own if it set one, else ours.
const bootBackgrounds = (primaryColor: string | undefined, appTheme?: BootTheme) => {
  const brand = isValidHex(primaryColor) ? primaryColor : "#2B4C7E";
  const light = appTheme?.light?.background && isValidHex(appTheme.light.background) ? appTheme.light.background : "#FBFAF8";
  const dark = appTheme?.dark?.background && isValidHex(appTheme.dark.background) ? appTheme.dark.background : mix(brand, "#0b0f15", 0.9);
  return { light, dark };
};

const bootStyle = ({ light, dark }: { light: string; dark: string }) =>
  `html{--mb-boot-bg:${light};background:${light};color-scheme:light}`
  + `html[data-mobile-theme="dark"]{--mb-boot-bg:${dark};background:${dark};color-scheme:dark}`
  + `@media (prefers-color-scheme: dark){html:not([data-mobile-theme="light"]){--mb-boot-bg:${dark};background:${dark};color-scheme:dark}}`;

const serifFont = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mobile-serif",
  display: "swap"
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export async function generateViewport({ params }: { params: LayoutParams }): Promise<Viewport> {
  const { sdSlug } = await params;
  const { primaryColor } = await loadChurchAppearance(sdSlug);
  // Status bar matches the app background (derived from the brand hue), not the raw primary.
  const brand = isValidHex(primaryColor) ? primaryColor : "#2B4C7E";
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: mix(brand, "#FFFFFF", 0.955) },
      { media: "(prefers-color-scheme: dark)", color: mix(brand, "#0b0f15", 0.9) }
    ],
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover"
  };
}

export default async function MobileLayout({ children, params }: { children: React.ReactNode; params: LayoutParams }) {
  const { sdSlug } = await params;
  await EnvironmentHelper.initServerSide();
  const config = await ConfigHelper.load(sdSlug, "website");
  const { churchName, primaryColor } = await loadChurchAppearance(sdSlug);
  const region = (config.appearance as { region?: string })?.region;
  DateHelper.setLocale(region);
  const appTitle = (churchName && churchName.trim()) || sdSlug || "Church";
  const iconUrl = "/mobile/icon/192";
  const iconUrl512 = "/mobile/icon/512";
  const bootBg = bootBackgrounds(primaryColor, config.appTheme as BootTheme | undefined);
  // Our inline start-up script needs this request's CSP nonce (set by middleware) or the browser refuses to run it.
  const nonce = (await headers()).get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];

  return (
    <>
      <link rel="manifest" href={`/manifest.webmanifest?church=${encodeURIComponent(sdSlug)}`} />
      <link rel="apple-touch-icon" href={iconUrl} />
      <link rel="apple-touch-icon" sizes="192x192" href={iconUrl} />
      <link rel="apple-touch-icon" sizes="512x512" href={iconUrl512} />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      <meta name="apple-mobile-web-app-title" content={appTitle} />
      <link rel="preconnect" href="https://content.churchapps.org" />
      <link rel="preconnect" href="https://content.lessons.church" />
      <Script
        id="b1-install-prompt"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{ __html: `(function(){if(typeof window==="undefined")return;var state=window.__b1InstallPromptState=window.__b1InstallPromptState||{deferredPrompt:null,installed:false};var detect=function(){try{return !!((window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||(window.navigator&&window.navigator.standalone===true));}catch(_e){return false;}};state.installed=detect();window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();state.deferredPrompt=e;state.installed=false;});window.addEventListener("appinstalled",function(){state.installed=true;state.deferredPrompt=null;});window.addEventListener("pageshow",function(){state.installed=detect();if(state.installed)state.deferredPrompt=null;});})();` }}
      />
      {/* Dark mode with no white flash: light or dark is picked, and the page painted in it, before anything else draws. */}
      <style dangerouslySetInnerHTML={{ __html: bootStyle(bootBg) }} />
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BOOT_THEME_SCRIPT }} />
      <div className={serifFont.variable}>
        <ChurchDateLocale region={region}>
          <MobileClientLayout churchGaId={config.ga4MeasurementId}>
            <PwaRegister />
            <MobileKeepAlive sdSlug={sdSlug} config={config}>{children}</MobileKeepAlive>
          </MobileClientLayout>
        </ChurchDateLocale>
      </div>
    </>
  );
}
