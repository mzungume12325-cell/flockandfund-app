// Flock & Fund: the church's public texting page, /texting on its own address (Figma "Texting consent":
// phone 158:7, desktop 158:78). Phone carriers read it when they approve the church's texting number, and the
// "Get a texting number" form points them here. It says who texts, what about, how often, how to join, stop
// and get help, the costs and what happens to the number. English only for now: it is written for US carriers.
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigHelper, EnvironmentHelper } from "@/helpers";
import { fetchCachedOrNull } from "@/helpers/ConfigHelper";

type Params = Promise<{ sdSlug: string }>;

interface TextingProgram {
  churchName?: string;
  subDomain?: string;
  phoneNumber?: string | null;
  helpContact?: string | null;
  monthlyMax?: number;
}

export const revalidate = 300;

const phoneWords = (raw?: string | null) => {
  const digits = (raw || "").replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : (raw || "").trim();
};

async function load(sdSlug: string) {
  await EnvironmentHelper.initServerSide();
  const config = await ConfigHelper.load(sdSlug);
  const program = await fetchCachedOrNull<TextingProgram>("/texting/program/" + config.church.id, "MessagingApi", sdSlug);
  return { church: config.church, program };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { sdSlug } = await params;
  const { church } = await load(sdSlug);
  // Nearly the same page at every church. Carriers open it by its address; it only stays out of search results.
  return { robots: { index: false, follow: true }, title: `Texting at ${church.name}`, description: `How ${church.name} uses text messages, and how to join, stop or get help.` };
}

const ink = "#1c1b19";
const muted = "#5f5b55";
const line = "#e4e0d8";
const navy = "#2b4c7e";
const serif = "'Source Serif 4', Georgia, 'Times New Roman', serif";

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 style={{ fontFamily: serif, fontWeight: 600, fontSize: 22, lineHeight: "28px", margin: "28px 0 8px", color: ink }}>{children}</h2>
);

export default async function TextingPage({ params }: { params: Params }) {
  const { sdSlug } = await params;
  const { church, program } = await load(sdSlug);
  const name = program?.churchName || church.name || "Our church";
  const place = [church.city, church.state].filter(Boolean).join(", ");
  const number = phoneWords(program?.phoneNumber);
  const max = program?.monthlyMax || 8;
  const help = (program?.helpContact || "").trim();
  const helpIsEmail = help.includes("@");
  const numberOr = (words: string) => (number ? number : words);

  const glance: [string, string][] = [
    ["Who texts you", `${name}, through Flock & Fund`],
    ["What we send", "Church news, reminders and serving schedules"],
    ["How often", `Up to ${max} texts a month`],
    ["To stop", "Reply STOP to any text"],
    ["For help", help ? "Reply HELP, or contact the church office" : "Reply HELP to any text"],
    ["Cost", "Message and data rates may apply"]
  ];

  return (
    <main data-testid="texting-page" style={{ background: "#faf8f4", color: ink, fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif", fontSize: 16, lineHeight: "24px", minHeight: "100vh" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "14px 20px", borderBottom: `1px solid ${line}`, background: "#fff" }}>
        <div>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: 17 }}>{name}</div>
          {place && <div style={{ fontSize: 13, color: muted }}>{place}</div>}
        </div>
        <Link href="/mobile/login?returnUrl=%2Fmobile%2FnotificationPrefs" style={{ color: navy, fontWeight: 600, textDecoration: "none", padding: "10px 4px" }}>Sign in</Link>
      </header>

      <article style={{ maxWidth: 680, margin: "0 auto", padding: "28px 20px 40px" }}>
        <h1 style={{ fontFamily: serif, fontWeight: 600, fontSize: 32, lineHeight: "38px", margin: "0 0 12px" }}>Texting at {name}</h1>
        <p style={{ color: muted, margin: 0 }}>{name} sends text messages only to people who ask for them. This page explains what we send, how often, and how to start or stop.</p>

        <section aria-label="At a glance" style={{ marginTop: 20, background: "#fff", border: `1px solid ${line}`, borderRadius: 16, padding: "4px 16px" }}>
          <dl style={{ margin: 0 }}>
            {glance.map(([k, v], i) => (
              <div key={k} style={{ padding: "12px 0", borderTop: i ? `1px solid ${line}` : "none" }}>
                <dt style={{ fontWeight: 600, fontSize: 15 }}>{k}</dt>
                <dd style={{ margin: 0, color: muted, fontSize: 15 }}>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <H2>Who texts you</H2>
        <p style={{ margin: 0 }}>{name}{place ? ` in ${place}` : ""} sends these texts. We send them through Flock &amp; Fund, the app and records service the church uses.{number ? ` Texts come from ${number}.` : ""}</p>

        <H2>What we send</H2>
        <ul style={{ margin: 0, paddingLeft: 22 }}>
          <li>Church news and announcements</li>
          <li>Reminders for services and events</li>
          <li>Volunteer and serving schedules</li>
        </ul>

        <H2>How often</H2>
        <p style={{ margin: 0 }}>Up to {max} texts a month. Most months it is fewer.</p>

        <H2>How to join</H2>
        <p style={{ margin: "0 0 8px" }}>Texts are only for people who ask for them. Two ways to join:</p>
        <ol style={{ margin: "0 0 8px", paddingLeft: 22 }}>
          <li>In the church app: sign in, open Me, then Notification settings, and tick &ldquo;Text me church news, reminders and schedules&rdquo;.</li>
          <li>By text: send START to {numberOr("the church's texting number")}.</li>
        </ol>
        <p style={{ margin: 0 }}>We send one text to confirm. You can also tell us yes in person or on a signed card.</p>

        <H2>How to stop</H2>
        <p style={{ margin: 0 }}>Reply STOP to any text. We send one last text to confirm, and then no more. To join again, text START to {numberOr("the church's texting number")}.</p>

        <H2>Help</H2>
        <p style={{ margin: 0 }}>
          Reply HELP to any text
          {help ? <>, or contact the church office at {helpIsEmail ? <a href={"mailto:" + help} style={{ color: navy }}>{help}</a> : help}</> : null}.
        </p>

        <H2>Costs</H2>
        <p style={{ margin: 0 }}>Message and data rates may apply. {name} does not charge for texts.</p>

        <H2>Your number</H2>
        <p style={{ margin: 0 }}>We never share or sell your number. We use it only to send the texts you asked for.</p>

        <section style={{ marginTop: 32, background: "#eef1f7", borderRadius: 16, padding: 20 }}>
          <h2 style={{ fontFamily: serif, fontWeight: 600, fontSize: 20, margin: "0 0 4px" }}>Turn on texts in the church app</h2>
          <p style={{ margin: "0 0 16px", color: muted }}>Sign in, then tick the box in Notification settings.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/mobile/login?returnUrl=%2Fmobile%2FnotificationPrefs" data-testid="texting-sign-in" style={{ flex: "1 1 140px", textAlign: "center", background: navy, color: "#fff", borderRadius: 10, padding: "12px 16px", fontWeight: 600, textDecoration: "none" }}>Sign in</Link>
            <Link href="/mobile/login?action=register&returnUrl=%2Fmobile%2FnotificationPrefs" style={{ flex: "1 1 140px", textAlign: "center", background: "#fff", color: navy, border: `1px solid ${navy}`, borderRadius: 10, padding: "11px 16px", fontWeight: 600, textDecoration: "none" }}>Create an account</Link>
          </div>
        </section>
      </article>

      <footer style={{ borderTop: `1px solid ${line}`, padding: "16px 20px", fontSize: 13, color: muted, textAlign: "center" }}>
        {name}{place ? ` · ${place}` : ""} · <a href="https://flockandfund.com/privacy.html" style={{ color: muted }}>Privacy</a> · Made with Flock &amp; Fund
      </footer>
    </main>
  );
}
