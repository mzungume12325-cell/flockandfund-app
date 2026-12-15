// Flock & Fund: Report and Block for member messages (App Review guideline 1.2; Figma 112:245 to 112:582).
// No React and no server calls here, so it can be unit-tested (tests/unit/memberModeration.test.ts).

export const REPORT_REASONS = ["harassment", "inappropriate", "spam", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const NOTE_LIMIT = 500;

interface FromPerson { personId?: string | null }

/** Leaves out messages from people I blocked. The server already does this; a message that arrives live may not. */
export const withoutBlocked = <M extends FromPerson>(messages: M[], blocked: ReadonlySet<string> | string[]): M[] => {
  const set = blocked instanceof Set ? blocked : new Set(blocked as string[]);
  if (set.size === 0) return messages;
  return messages.filter((m) => !m.personId || !set.has(m.personId));
};

/** Someone else's message, with a person behind it: the only kind that can be reported or whose sender can be blocked. */
export const canReportMessage = (message: FromPerson & { id?: string }, myPersonId?: string | null) =>
  !!message.id && !!message.personId && message.personId !== myPersonId;

/** The body the server takes for a report: a reason from the list and a trimmed note, or nothing when it's empty. */
export const reportBody = (messageId: string, reason: ReportReason, note: string) => {
  const trimmed = note.trim().slice(0, NOTE_LIMIT);
  return trimmed ? { messageId, reason, note: trimmed } : { messageId, reason };
};

/** "Block Sam Carter" when we know the name, otherwise the plain verb. `withName` carries a {} for the name. */
export const blockLabel = (name: string | undefined, withName: string, plain: string) => (name?.trim() ? withName.replace("{}", name.trim()) : plain);

/** The words the server sends back when a message was refused for its words, if that is why. */
export const refusedForWords = (err: unknown) => /objectionable|can't be posted/i.test(String((err as { message?: string })?.message ?? err ?? ""));

/** The server refuses a private message across a block, either way round ("blocked" in its reply). */
export const refusedForBlock = (err: unknown) => /\bblocked\b/i.test(String((err as { message?: string })?.message ?? err ?? ""));
