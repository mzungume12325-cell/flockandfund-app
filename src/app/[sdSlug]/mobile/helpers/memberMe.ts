// Flock & Fund: the wording and sorting behind the member app's Check in, Me and Directory screens
// (Figma check in 55:221, me 52:186, directory 55:444, list row 52:13).
// No React and no server calls here, so it can be unit-tested (tests/unit/memberMe.test.ts).

export interface NameLike { first?: string | null; last?: string | null; display?: string | null }
export interface PersonLike {
  id?: string;
  name?: NameLike;
  birthDate?: string | Date | null;
  membershipStatus?: string | null;
}
export interface CountWords { one: string; many: string }

const count = (n: number, words: CountWords) => (n === 1 ? words.one : words.many.replace("{}", String(n)));

/** Full years since the birth date, or null when there is none (or it is not a date, or in the future). */
export const ageOf = (birthDate: string | Date | null | undefined, now = new Date()): number | null => {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (isNaN(born.getTime()) || born.getTime() > now.getTime()) return null;
  // Birth dates are stored as a day; UTC keeps "born on the 20th" the 20th whatever the phone's time zone.
  let age = now.getFullYear() - born.getUTCFullYear();
  if (now.getMonth() < born.getUTCMonth() || (now.getMonth() === born.getUTCMonth() && now.getDate() < born.getUTCDate())) age--;
  return age < 0 ? null : age;
};

/** A household member on the check-in list: children carry their age ("Sofia, age 7"), adults are just their name. `withAge` carries {name} and {age}. */
export const checkinName = (person: PersonLike, withAge: string, now = new Date()) => {
  const name = (person.name?.display || [person.name?.first, person.name?.last].filter(Boolean).join(" ")).trim();
  const age = ageOf(person.birthDate, now);
  return age !== null && age < 18 && name ? withAge.replace("{name}", name).replace("{age}", String(age)) : name;
};

export interface Placement { group: string; time?: string }

/** Where a person is headed: "Kids church" with one service time, "Kids church · 9:00 AM, Nursery · 10:30 AM" with several. */
export const placementLine = (placements: Placement[], showTimes: boolean) =>
  placements.map((p) => (showTimes && p.time ? `${p.group} · ${p.time}` : p.group)).filter(Boolean).join(", ");

/** The line under a service's name: the parts that are known, in order. */
export const dotLine = (parts: (string | null | undefined | false)[]) => parts.map((p) => (p || "").trim()).filter(Boolean).join(" · ");

/** "Gonzalez household · 3 people". `household` carries a {} for the last name; with no last name only the count is said. */
export const householdLine = (lastName: string | null | undefined, people: number, household: string, words: CountWords) =>
  dotLine([(lastName || "").trim() && household.replace("{}", (lastName || "").trim()), people > 0 && count(people, words)]);

export interface GiftLike { donationDate?: string | Date | null; currency?: string | null; amount?: number | string | null; fund?: { amount?: number | string | null } | null }

// A gift's date is a day sent as midnight UTC; read as a moment, January 1 is still last year in the US.
const giftYear = (date: string | Date) => (typeof date === "string" ? Number(date.slice(0, 4)) : date.getFullYear());

/** This calendar year's gifts. Gifts in more than one currency cannot be added up without the exchange table, so the total is null then. */
export const givenInYear = (gifts: GiftLike[], year: number) => {
  const mine = gifts.filter((g) => g.donationDate && giftYear(g.donationDate) === year);
  const currencies = new Set(mine.map((g) => (g.currency || "usd").toLowerCase()));
  const total = currencies.size === 1 ? mine.reduce((sum, g) => sum + Number(g.fund?.amount ?? g.amount ?? 0), 0) : null;
  return { year, count: mine.length, total, currency: [...currencies][0] || "usd" };
};

/** How many of the visits fall inside the last `days` days. */
export const visitsSince = (visits: { visitDate?: string | Date | null }[], days: number, now = new Date()) => {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return visits.filter((v) => v.visitDate && new Date(v.visitDate).getTime() >= cutoff).length;
};

const displayOf = (p: PersonLike) => p.name?.display || `${p.name?.first || ""} ${p.name?.last || ""}`.trim();

/** People whose name holds the typed text, whatever its case. Nothing typed keeps everyone. */
export const searchPeople = <T extends PersonLike>(people: T[], text: string): T[] => {
  const needle = text.trim().toLowerCase();
  return needle ? people.filter((p) => displayOf(p).toLowerCase().includes(needle)) : people;
};

export interface LetterSection<T> { title: string; people: T[] }

/** The directory by the first letter of the last name, A to Z; names that do not start with A-Z go last under `other`. */
export const letterSections = <T extends PersonLike>(people: T[], other: string): LetterSection<T>[] => {
  const groups = new Map<string, T[]>();
  people.forEach((p) => {
    const sortName = (p.name?.last || "").trim() || (p.name?.display || "").trim().split(" ").pop() || (p.name?.first || "").trim();
    let letter = sortName ? sortName.charAt(0).toUpperCase() : other;
    if (!/^[A-Z]$/.test(letter)) letter = other;
    groups.set(letter, [...(groups.get(letter) || []), p]);
  });
  const byName = (a: T, b: T) => (a.name?.last || "").toLowerCase().localeCompare((b.name?.last || "").toLowerCase())
    || (a.name?.first || "").toLowerCase().localeCompare((b.name?.first || "").toLowerCase());
  return [...groups.keys()]
    .sort((a, b) => (a === other ? 1 : b === other ? -1 : a.localeCompare(b)))
    .map((title) => ({ title, people: [...(groups.get(title) || [])].sort(byName) }));
};

export interface ContactLike { mobilePhone?: string | null; homePhone?: string | null; email?: string | null }
export interface ContactPerson { id?: string; optedOut?: boolean; allowDirectMessages?: boolean; contactInfo?: ContactLike | null }

/**
 * The ways to reach someone from their page. A person who asked not to be listed offers none; your own page offers none
 * (it offers Edit instead). Calling uses the mobile number, or the home number when there is no mobile; texting needs a mobile.
 */
export const reachWays = (person: ContactPerson | null | undefined, isOwn: boolean) => {
  const none = { message: false, call: "", text: "", email: "" };
  if (!person || person.optedOut || isOwn) return none;
  const mobile = (person.contactInfo?.mobilePhone || "").trim();
  const home = (person.contactInfo?.homePhone || "").trim();
  const email = (person.contactInfo?.email || "").trim();
  return {
    message: !!person.id && person.allowDirectMessages !== false,
    call: mobile || home ? `tel:${mobile || home}` : "",
    text: mobile ? `sms:${mobile}` : "",
    email: email ? `mailto:${email}` : ""
  };
};
