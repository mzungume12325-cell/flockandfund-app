// Flock & Fund: the sorting and wording behind the member app's My sign-ups, Notification settings, Live service and
// Delete my account screens (Figma 92:221, 93:221, 94:221, 95:245). No React and no server calls here, so it can be
// unit-tested (tests/unit/memberRest.test.ts).

export interface RegistrationLike {
  id?: string;
  status?: string;
  totalAmount?: number | string | null;
  amountPaid?: number | string | null;
  formSubmissionId?: string | null;
  event?: { start?: string | Date | null; formId?: string | null } | null;
}

export type SignUpState = "balance" | "registered" | "pending" | "waitlisted" | "cancelled";

const num = (v: number | string | null | undefined): number => (v == null || isNaN(Number(v)) ? 0 : Number(v));

/** What is still owed, to the cent. */
export const balanceDue = (reg: RegistrationLike) => Math.round((num(reg.totalAmount) - num(reg.amountPaid)) * 100) / 100;

/** The one word a sign-up gets: money owed comes first, then what the church said about it. */
export const signUpState = (reg: RegistrationLike): SignUpState => {
  if (reg.status === "cancelled") return "cancelled";
  if (reg.status === "waitlisted") return "waitlisted";
  if (balanceDue(reg) > 0) return "balance";
  if (reg.status === "pending") return "pending";
  return "registered";
};

/** Sign-ups made before the event had questions (or added by staff) still owe the answers. */
export const needsAnswers = (reg: RegistrationLike) => reg.status !== "cancelled" && !!reg.event?.formId && !reg.formSubmissionId;

const startOf = (reg: RegistrationLike) => {
  const s = reg.event?.start;
  const t = s ? new Date(s).getTime() : NaN;
  return isNaN(t) ? null : t;
};

/** Coming up (soonest first, cancelled ones last) and past (latest first). A sign-up with no date counts as coming up. */
export const splitSignUps = <T extends RegistrationLike>(list: T[] | null | undefined, now = Date.now()) => {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const r of list || []) {
    const t = startOf(r);
    if (t !== null && t < now) past.push(r); else upcoming.push(r);
  }
  const cancelledLast = (a: T, b: T) => (a.status === "cancelled" ? 1 : 0) - (b.status === "cancelled" ? 1 : 0);
  upcoming.sort((a, b) => cancelledLast(a, b) || (startOf(a) ?? Infinity) - (startOf(b) ?? Infinity));
  past.sort((a, b) => (startOf(b) ?? 0) - (startOf(a) ?? 0));
  return { upcoming, past };
};

/** "22:00" for the server, "10:00 PM" for people. Anything that is not a time stays as it was typed. */
export const clockWords = (hhmm: string | null | undefined, locale?: string) => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((hhmm || "").trim());
  if (!m) return (hhmm || "").trim();
  const d = new Date(2000, 0, 1, Number(m[1]), Number(m[2]));
  return d.toLocaleTimeString(locale || "en-US", { hour: "numeric", minute: "2-digit" });
};

/** True for a time the server takes (HH:MM, 24-hour), or for nothing at all (quiet hours off). */
export const isClock = (v: string) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** The words for quiet hours: "10:00 PM to 7:00 AM", or "" when they are off (either end missing). */
export const quietHoursWords = (start: string | null | undefined, end: string | null | undefined, to: string, locale?: string) => {
  if (!start || !end) return "";
  return `${clockWords(start, locale)} ${to} ${clockWords(end, locale)}`;
};

/** Delete my account asks for the word DELETE; spaces and small letters are forgiven. */
export const deleteConfirmed = (typed: string, word = "DELETE") => typed.trim().toUpperCase() === word.toUpperCase();

/**
 * What to show when the server refuses to delete the account. The server's own sentence when it sent one (it says why,
 * for example "You are the only Domain Admin for …"), otherwise our plain fallback: a lost connection or a bare
 * status line ("Internal Server Error") means nothing to a member.
 */
export const deleteRefusal = (err: unknown, fallback: string) => {
  if (!err || (err as { name?: string }).name === "TypeError") return fallback;
  const msg = String((err as { message?: string }).message ?? err).trim();
  if (!msg || msg.length > 400 || /^(error|bad request|unauthorized|forbidden|not found|internal server error|service unavailable|bad gateway|gateway timeout|failed to fetch|load failed|networkerror.*)$/i.test(msg) || /<\/?[a-z][\s\S]*>|^\{|^\[/i.test(msg)) return fallback;
  return msg;
};

export interface StartedWords { soon: string; now: string; minutes: { one: string; many: string }; hours: { one: string; many: string } }

/** How long a live service has been on, from its service time: "Starts soon" during the early start, then minutes, then hours. */
export const startedWords = (sinceStartMs: number | null, words: StartedWords) => {
  if (sinceStartMs === null || isNaN(sinceStartMs)) return "";
  if (sinceStartMs < 0) return words.soon;
  const minutes = Math.floor(sinceStartMs / 60000);
  if (minutes < 1) return words.now;
  if (minutes < 60) return (minutes === 1 ? words.minutes.one : words.minutes.many).replace("{}", String(minutes));
  const hours = Math.floor(minutes / 60);
  return (hours === 1 ? words.hours.one : words.hours.many).replace("{}", String(hours));
};
