// Communication contract shared by the server and the web client (GC-ADR-005).
// The server enforces every rule here on every request; the client uses the
// same tables so the buttons it shows are exactly the answers the server accepts.
import { z } from "zod";

export const CommKind = z.enum(["message", "help", "check", "plan"]);
export type CommKind = z.infer<typeof CommKind>;

/** Immediate welfare questions. */
export const CheckPrompt = z.enum(["ok", "arrived", "checkin", "need_help"]);
export type CheckPrompt = z.infer<typeof CheckPrompt>;
/** Agreed one-time check-ins. */
export const PlanPrompt = z.enum(["arrive_by", "back_by"]);
export type PlanPrompt = z.infer<typeof PlanPrompt>;
export type Prompt = CheckPrompt | PlanPrompt;

export const Answer = z.enum(["ok", "arrived", "back", "delayed", "contact_me", "need_help", "no_help"]);
export type Answer = z.infer<typeof Answer>;

/**
 * Which answers belong to which question, in display order. `done` answers
 * complete that person's part of the check; the others are recorded and keep
 * the check (or agreement) open. `delayed` on an agreement leads to a new time.
 */
export const ANSWERS: Record<Prompt, { primary: Answer; others: readonly Answer[]; done: readonly Answer[] }> = {
  ok:        { primary: "ok",      others: ["contact_me", "need_help"],             done: ["ok"] },
  arrived:   { primary: "arrived", others: ["delayed", "contact_me", "need_help"],  done: ["arrived"] },
  checkin:   { primary: "ok",      others: ["delayed", "contact_me", "need_help"],  done: ["ok"] },
  need_help: { primary: "no_help", others: ["need_help", "contact_me"],             done: ["no_help"] },
  arrive_by: { primary: "arrived", others: ["delayed", "contact_me", "need_help"],  done: ["arrived"] },
  back_by:   { primary: "back",    others: ["delayed", "contact_me", "need_help"],  done: ["back"] },
};
export function allowedAnswers(prompt: Prompt): Answer[] {
  const a = ANSWERS[prompt];
  return [a.primary, ...a.others];
}
export function isDoneAnswer(prompt: Prompt, answer: Answer): boolean {
  return ANSWERS[prompt].done.includes(answer);
}

export const LIMITS = {
  textMax: 500,
  recipientsMax: 20,
  watchersMax: 5,
  /** A confirmed command must reach the server within this time or it is not sent. */
  commandValidityMs: { message: 24 * 3600_000, check: 3600_000, plan: 3600_000, help: 10 * 60_000, action: 3600_000 },
  /** Rolling window for sending limits. Help has its own allowance, so ordinary traffic cannot use it up. */
  windowMs: 10 * 60_000,
  routinePerWindow: 20,
  helpPerWindow: 3,
  openHelpPerSender: 2,
  perRecipientPerWindow: 8,
  duplicateWindowMs: 2 * 60_000,
  graceMinutes: { min: 0, max: 120, default: 15 },
  /** How long after the grace period an agreement stays open for a late answer. */
  lateWindowMs: 12 * 3600_000,
  planHorizonMs: 14 * 24 * 3600_000,
  /** Open help requests and checks are closed as unanswered after this, never as resolved. */
  ageMs: 24 * 3600_000,
  historyPage: 30,
};

const OpId = z.uuid();
const RecordId = z.uuid();
const UserRef = z.object({ id: z.string().min(1).max(256), gen: z.number().int().positive() }).strict();
const Text = z.string().max(LIMITS.textMax).refine(s => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(s), "control characters");
const Point = z.object({ type: z.literal("Point"), coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]) }).strict();
const Context = z.object({ label: z.string().trim().min(1).max(120) }).strict();
const ValidUntil = z.number().int().positive();
/** Local wall time with offset, as the person chose it, plus the zone it was chosen in. */
export const ZonedTime = z.object({
  at: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d$/),
  zone: z.string().min(1).max(64),
}).strict();
export type ZonedTime = z.infer<typeof ZonedTime>;

const base = { op: OpId, record: RecordId, validUntil: ValidUntil };
const audience = z.array(UserRef).min(1).max(LIMITS.recipientsMax);

export const CommCommand = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("message"), to: audience, text: Text.refine(s => s.trim().length > 0, "empty"), important: z.boolean() }).strict(),
  z.object({ ...base, action: z.literal("help"), to: audience, text: Text, location: Point.nullable(), context: Context.nullable() }).strict(),
  z.object({ ...base, action: z.literal("check"), to: audience, prompt: CheckPrompt }).strict(),
  z.object({ ...base, action: z.literal("plan"), prompt: PlanPrompt, subject: UserRef, watchers: z.array(UserRef).max(LIMITS.watchersMax),
    due: ZonedTime, graceMinutes: z.number().int().min(LIMITS.graceMinutes.min).max(LIMITS.graceMinutes.max),
    notifyWatchers: z.boolean(), context: Context.nullable(), location: Point.nullable() }).strict(),
  z.object({ ...base, action: z.literal("seen") }).strict(),
  z.object({ ...base, action: z.literal("answer"), answer: Answer }).strict(),
  z.object({ ...base, action: z.literal("offer") }).strict(),
  z.object({ ...base, action: z.literal("withdraw_offer") }).strict(),
  z.object({ ...base, action: z.literal("confirm"), helper: z.string().min(1).max(256) }).strict(),
  z.object({ ...base, action: z.literal("accept") }).strict(),
  z.object({ ...base, action: z.literal("decline") }).strict(),
  z.object({ ...base, action: z.literal("leave") }).strict(),
  z.object({ ...base, action: z.literal("extend"), due: ZonedTime, scheduleRev: z.number().int().min(1) }).strict(),
  z.object({ ...base, action: z.literal("follow_up") }).strict(),
  z.object({ ...base, action: z.literal("resolve") }).strict(),
  z.object({ ...base, action: z.literal("cancel") }).strict(),
]);
export type CommCommand = z.infer<typeof CommCommand>;
export const CREATE_ACTIONS = ["message", "help", "check", "plan"] as const;
export function isCreate(c: Pick<CommCommand, "action">): c is Extract<CommCommand, { action: typeof CREATE_ACTIONS[number] }> {
  return (CREATE_ACTIONS as readonly string[]).includes(c.action);
}

/** Every reason the server can refuse a command. The client maps each to one short sentence. */
export const RejectCode = z.enum([
  "invalid", "expired", "unavailable", "audience_changed", "not_allowed", "closed",
  "stale", "slow_down", "duplicate", "too_many_open", "op_reused", "bad_time",
]);
export type RejectCode = z.infer<typeof RejectCode>;

export const CommResult = z.discriminatedUnion("status", [
  z.object({ status: z.literal("accepted"), op: OpId, record: RecordId, revision: z.number().int().positive(), replay: z.boolean() }).strict(),
  z.object({ status: z.literal("rejected"), op: OpId, code: RejectCode }).strict(),
]);
export type CommResult = z.infer<typeof CommResult>;

const Person = z.object({ id: z.string(), name: z.string() });
export const PartyView = z.object({
  id: z.string(), name: z.string(), role: z.enum(["recipient", "subject", "watcher"]),
  consent: z.enum(["none", "invited", "accepted", "declined", "left"]).optional(),
  seenAt: z.string().nullable().optional(), answer: Answer.nullable().optional(), answeredAt: z.string().nullable().optional(),
  offer: z.enum(["none", "offered", "withdrawn"]).optional(),
});
export type PartyView = z.infer<typeof PartyView>;
export const Phase = z.enum(["proposed", "scheduled", "due", "overdue", "open", "closed"]);
export type Phase = z.infer<typeof Phase>;
export const Outcome = z.enum(["resolved", "cancelled", "aged", "done", "completed", "declined", "expired", "account_deleted"]);
export type Outcome = z.infer<typeof Outcome>;

export const RecordView = z.object({
  id: z.uuid(), kind: CommKind, revision: z.number().int(), scheduleRev: z.number().int(),
  createdAt: z.string(), from: Person, mine: z.boolean(),
  myRole: z.enum(["sender", "recipient", "subject", "watcher", "invited"]),
  text: z.string(), important: z.boolean(), prompt: z.union([CheckPrompt, PlanPrompt]).nullable(),
  phase: Phase, outcome: Outcome.nullable(), closedAt: z.string().nullable(),
  audience: z.array(Person),
  parties: z.array(PartyView),
  due: ZonedTime.nullable(), dueAt: z.string().nullable(), graceMinutes: z.number().int().nullable(), notifyWatchers: z.boolean().nullable(),
  helper: Person.nullable(), location: Point.nullable(), context: Context.nullable(),
  followUp: Person.nullable(),
  needsAction: z.boolean(), unseen: z.boolean(),
  /** An open help request older than a day: still open, shown lower and with its age. */
  aged: z.boolean(),
}).strict();
export type RecordView = z.infer<typeof RecordView>;

export const InboxResponse = z.object({
  now: z.string(), active: z.array(RecordView), history: z.array(RecordView), more: z.string().nullable(),
}).strict();
export type InboxResponse = z.infer<typeof InboxResponse>;

export const DirectoryResponse = z.object({
  self: z.object({ id: z.string(), gen: z.number().int() }),
  people: z.array(z.object({ id: z.string(), name: z.string(), gen: z.number().int() })),
}).strict();
export type DirectoryResponse = z.infer<typeof DirectoryResponse>;

/**
 * What needs the account across its groups: counts only, plus the first record to open.
 * help: help requests waiting for this person; checks: welfare checks to answer and check-ins that are due,
 * overdue or need consent; messages: important messages not yet marked "Sett"; unread: ordinary messages
 * not yet seen. total is their sum, the number on the envelope.
 */
export const AttentionResponse = z.object({
  now: z.string(),
  groups: z.array(z.object({
    id: z.uuid(), name: z.string(), icon: z.enum(["people", "home", "shield"]),
    // Role and membership generation, so a changed role or a new membership is noticed (GC-ADR-005 A21).
    role: z.string().optional(), generation: z.string().optional(),
    help: z.number().int(), checks: z.number().int(), messages: z.number().int(), unread: z.number().int(),
    total: z.number().int(), first: z.uuid().nullable(),
  }).strict()),
}).strict();
export type AttentionResponse = z.infer<typeof AttentionResponse>;
export type GroupIcon = AttentionResponse["groups"][number]["icon"];

/**
 * Converts a local date-time ("2026-03-29T02:30") in an IANA zone to every instant
 * that shows that wall time there: none in a spring-forward gap, two in an
 * autumn overlap, otherwise one. Uses only Intl, so it runs in browsers and Node.
 */
export function zonedInstants(local: string, zone: string): number[] {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(local);
  if (!m) return [];
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const out = new Set<number>();
  for (const guess of [asUtc - 14 * 3600_000, asUtc, asUtc + 14 * 3600_000]) {
    const off = offsetMinutes(guess, zone);
    const candidate = asUtc - off * 60_000;
    if (wallTime(candidate, zone) === local) out.add(candidate);
  }
  return [...out].sort((a, b) => a - b);
}
export function offsetMinutes(instant: number, zone: string): number {
  const p = parts(instant, zone);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return Math.round((asUtc - Math.floor(instant / 60_000) * 60_000) / 60_000);
}
export function wallTime(instant: number, zone: string): string {
  const p = parts(instant, zone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** The instant written as local wall time with its offset, e.g. 2026-12-04T18:20+01:00. */
export function zonedLabel(instant: number, zone: string): string {
  const off = offsetMinutes(instant, zone);
  const sign = off < 0 ? "-" : "+";
  const abs = Math.abs(off);
  return `${wallTime(instant, zone)}${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}
/** Server-side check: the offset and wall time must name one real instant in that zone. */
export function parseZoned(t: ZonedTime): number | null {
  const instant = Date.parse(t.at);
  if (!Number.isFinite(instant)) return null;
  try { if (zonedLabel(instant, t.zone) !== t.at) return null; } catch { return null; }
  return instant;
}
function parts(instant: number, zone: string): Record<string, string> {
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return Object.fromEntries(fmt.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
}
