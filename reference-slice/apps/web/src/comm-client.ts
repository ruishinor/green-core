// Client half of communication (GC-ADR-005). Talks to the server's session-protected routes.
// A confirmed command is stored before it is sent and removed only when the server's answer parses as a
// known result; anything else leaves it pending, and a retry uses the same operation id so the server
// answers from its receipt instead of creating a second record. An expired command is never resent:
// it is looked up, and if no receipt exists the person decides.
import { CommResult, InboxResponse, DirectoryResponse, AttentionResponse, LIMITS, type CommCommand, type GroupIcon } from "@gc/domain";

export const COMM_ENABLED = import.meta.env.VITE_COMM === "1";
const BASE = (import.meta.env.VITE_GC_API as string | undefined) ?? "";

export class HttpError extends Error { constructor(readonly status: number) { super("http " + status); } }

export interface Session { id: string; name: string }
export interface Group { id: string; name: string; kind: string; icon: GroupIcon; role: string; members: number; generation?: string }
export interface Invitation { id: string; workspace: { id: string; name: string; icon: GroupIcon }; from: string }
export interface Member { id: string; name: string; role: string; me: boolean }
export interface Status { enabled: boolean; push: boolean; signedIn: boolean }

let account: string | null = null;
async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.body) headers["content-type"] = "application/json";
  if (account) headers["x-gc-account-id"] = account;
  return fetch(BASE + path, { ...init, headers, credentials: "include", cache: "no-store" });
}
async function json<T>(path: string, parse: (v: unknown) => T, init?: RequestInit): Promise<T> {
  const r = await call(path, init);
  if (!r.ok) throw new HttpError(r.status);
  return parse(await r.json());
}

export async function currentSession(): Promise<Session | null> {
  const r = await call("/api/auth/get-session");
  if (!r.ok) throw new HttpError(r.status);
  const v = await r.json().catch(() => null) as { user?: { id: string; name: string } } | null;
  account = v?.user?.id ?? null;
  return v?.user ? { id: v.user.id, name: v.user.name } : null;
}
export async function signIn(email: string, password: string): Promise<Session | null> {
  account = null;
  const r = await call("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email, password }) });
  if (r.status === 401 || r.status === 400 || r.status === 403) return null;
  if (!r.ok) throw new HttpError(r.status);
  return currentSession();
}
export async function signOut(): Promise<void> {
  await call("/api/auth/sign-out", { method: "POST", body: "{}" }).catch(() => undefined);
  account = null;
}
export const groups = () => json("/api/workspaces", v => (v as Group[]).filter(g => g.kind === "shared"));
/** Whether this server and account can use messages. Throws when there is no server (private use only). */
export const status = () => json("/api/comm-status", v => v as Status);
export const attention = () => json("/api/comm/attention", v => AttentionResponse.parse(v));
export const invitations = () => json("/api/invitations", v => v as Invitation[]);
export async function answerInvitation(id: string, accept: boolean): Promise<string | null> {
  const r = await call(`/api/invitations/${id}/${accept ? "accept" : "decline"}`, { method: "POST", body: "{}" });
  if (r.status === 404) return null;
  if (!r.ok) throw new HttpError(r.status);
  return ((await r.json()) as { workspace: string }).workspace;
}
export async function createGroup(name: string, icon: GroupIcon): Promise<string> {
  const r = await call("/api/workspaces", { method: "POST", body: JSON.stringify({ name, kind: "shared", icon }) });
  if (!r.ok) throw new HttpError(r.status);
  return ((await r.json()) as { id: string }).id;
}
export const groupPeople = (ws: string) => json(`/api/workspaces/${ws}/people`, v => v as { self: { id: string; role: string }; people: Member[] });
async function ok(path: string, init: RequestInit) { const r = await call(path, init); if (!r.ok) throw new HttpError(r.status); }
export const invite = (ws: string, email: string) => ok(`/api/workspaces/${ws}/invitations`, { method: "POST", body: JSON.stringify({ email, role: "member" }) });
export const removeMember = (ws: string, id: string) => ok(`/api/workspaces/${ws}/members/${encodeURIComponent(id)}`, { method: "DELETE" });
export const changeRole = (ws: string, id: string, role: "coordinator" | "member" | "viewer") =>
  ok(`/api/workspaces/${ws}/members/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ role }) });
/** An active arrangement that stands in the way of deleting the account, and the person's part in it. */
export interface Arrangement { workspaceId: string; group: string; recordId: string; kind: "help" | "check" | "plan"; role: "requester" | "asker" | "organiser" | "subject" | "helper" }
/** reviewed: a fingerprint of the arrangements as listed. Ending them with the account sends it back, so
 * one added or changed after the list was shown is never ended without a new look (GC-PROD-09). */
export interface DeletionBlockers { ownedGroups: { id: string; name: string }[]; active: number; arrangements: Arrangement[]; reviewed: string; result?: "blocked" | "changed" }
export const deletionBlockers = () => json("/api/account/deletion", v => v as DeletionBlockers);
/** Deletes the signed-in account. Blockers come back when something is in the way, or, with result
 * "changed", when the arrangements to end are no longer the ones shown; "password" means it was wrong.
 * reviewed: the person saw the list with this fingerprint and chose to end it all with the account (A33). */
export async function deleteAccount(password: string, reviewed?: string): Promise<"deleted" | "password" | DeletionBlockers> {
  const r = await call("/api/account/deletion", { method: "POST", body: JSON.stringify(reviewed ? { password, endArrangements: true, reviewed } : { password }) });
  if (r.status === 403) return "password";
  if (r.status === 409) return (await r.json()) as DeletionBlockers;
  if (!r.ok) throw new HttpError(r.status);
  return "deleted";
}
/** Handing a group to a coordinator (A34): offers for me to answer, and the one I made, per group. id names
 * this offer; it is new each time the offer is made again (GC-PROD-10). */
export interface OwnershipOffer { id: string; workspace: { id: string; name: string; icon: GroupIcon }; mine: boolean; from: string; to: { id: string; name: string } }
export const ownershipOffers = () => json("/api/ownership", v => v as OwnershipOffer[]);
export const offerOwnership = (ws: string, to: string) => ok(`/api/workspaces/${ws}/ownership`, { method: "POST", body: JSON.stringify({ to }) });
/** Withdraws only the offer the owner saw; a newer offer remains waiting. */
export async function withdrawOwnership(offer: OwnershipOffer): Promise<"done" | "gone"> {
  const r = await call(`/api/workspaces/${offer.workspace.id}/ownership`, { method: "DELETE", body: JSON.stringify({ offer: offer.id }) });
  if (r.status === 404 || r.status === 409) return "gone";
  if (!r.ok) throw new HttpError(r.status);
  return "done";
}
/** Answers the offer that was shown. "gone" when it was withdrawn, made again since, or is out of date. */
export async function answerOwnership(offer: OwnershipOffer, accept: boolean): Promise<"done" | "gone"> {
  const r = await call(`/api/ownership/${offer.workspace.id}/${accept ? "accept" : "decline"}`, { method: "POST", body: JSON.stringify({ offer: offer.id }) });
  if (r.status === 404 || r.status === 409) return "gone";
  if (!r.ok) throw new HttpError(r.status);
  return "done";
}
export const leaveGroup = (ws: string) => ok(`/api/workspaces/${ws}/membership`, { method: "DELETE" });
export const deleteGroup = (ws: string) => ok(`/api/workspaces/${ws}`, { method: "DELETE" });
export const people = (ws: string) => json(`/api/workspaces/${ws}/comm/people`, v => DirectoryResponse.parse(v));
export const inbox = (ws: string, before?: string | null) =>
  json(`/api/workspaces/${ws}/comm${before ? "?before=" + encodeURIComponent(before) : ""}`, v => InboxResponse.parse(v));

// ---------- Pending commands ----------

export type Outcome =
  | { kind: "done"; result: CommResult }
  | { kind: "unknown" }          // no usable answer: kept, will be retried with the same id
  | { kind: "expired" };         // too late to send and no receipt: the person decides

export interface Pending { cmd: CommCommand; ws: string; account: string; savedAt: number }

const key = (acc: string, ws: string) => `gc-comm-pending-v1:${acc}:${ws}`;
export function pendingFor(storage: Storage, acc: string, ws: string): Pending[] {
  try {
    const v = JSON.parse(storage.getItem(key(acc, ws)) ?? "[]");
    return Array.isArray(v) ? v.filter((p: Pending) => p?.account === acc && p?.ws === ws) : [];
  } catch { return []; }
}
function write(storage: Storage, acc: string, ws: string, list: Pending[]) {
  if (list.length) storage.setItem(key(acc, ws), JSON.stringify(list)); else storage.removeItem(key(acc, ws));
}
export function forget(storage: Storage, acc: string, ws: string, op: string) {
  write(storage, acc, ws, pendingFor(storage, acc, ws).filter(p => p.cmd.op !== op));
}

export interface Transport {
  post(ws: string, cmd: CommCommand): Promise<Response>;
  receipt(ws: string, op: string): Promise<Response>;
}
export const http: Transport = {
  post: (ws, cmd) => call(`/api/workspaces/${ws}/comm/commands`, { method: "POST", body: JSON.stringify(cmd) }),
  receipt: (ws, op) => call(`/api/workspaces/${ws}/comm/receipts/${op}`),
};

/** Builds a command with a fresh operation id and the validity for its kind. */
export function command<T extends Omit<CommCommand, "op" | "validUntil">>(body: T, now = Date.now()): T & { op: string; validUntil: number } {
  const kind = body.action as keyof typeof LIMITS.commandValidityMs;
  const ms = LIMITS.commandValidityMs[kind] ?? LIMITS.commandValidityMs.action;
  return { ...body, op: crypto.randomUUID(), validUntil: now + ms };
}

/** Stores, then sends. The entry is removed only on a result that parses. */
export async function submit(storage: Storage, acc: string, ws: string, cmd: CommCommand, t: Transport = http, now = Date.now()): Promise<Outcome> {
  const list = pendingFor(storage, acc, ws);
  if (!list.some(p => p.cmd.op === cmd.op)) write(storage, acc, ws, [...list, { cmd, ws, account: acc, savedAt: now }]);
  return attempt(storage, acc, ws, cmd, t, now);
}

export async function retry(storage: Storage, acc: string, ws: string, op: string, t: Transport = http, now = Date.now()): Promise<Outcome> {
  const p = pendingFor(storage, acc, ws).find(x => x.cmd.op === op);
  if (!p) return { kind: "unknown" };
  return attempt(storage, acc, ws, p.cmd, t, now);
}

async function attempt(storage: Storage, acc: string, ws: string, cmd: CommCommand, t: Transport, now: number): Promise<Outcome> {
  try {
    if (now > cmd.validUntil) {
      // Never send an expired command again. Ask whether the first attempt arrived.
      const r = await t.receipt(ws, cmd.op);
      if (r.status === 404) return { kind: "expired" };
      const parsed = CommResult.safeParse(await r.json());
      if (!r.ok || !parsed.success) return { kind: "unknown" };
      forget(storage, acc, ws, cmd.op);
      return { kind: "done", result: parsed.data };
    }
    const r = await t.post(ws, cmd);
    if (r.status === 404 || r.status === 401 || r.status === 409 && !(r.headers.get("content-type") ?? "").includes("json")) return { kind: "unknown" };
    const parsed = CommResult.safeParse(await r.json().catch(() => null));
    if (!parsed.success || parsed.data.op !== cmd.op) return { kind: "unknown" };
    forget(storage, acc, ws, cmd.op);
    return { kind: "done", result: parsed.data };
  } catch {
    return { kind: "unknown" };
  }
}

// ---------- Device notifications (Web Push) ----------

export async function pushKey(): Promise<string | null> {
  const r = await call("/api/push/key").catch(() => null);
  if (!r?.ok) return null;
  return ((await r.json()) as { publicKey: string }).publicKey;
}
const b64ToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
export async function enablePush(publicKey: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  if (await Notification.requestPermission() !== "granted") return false;
  const reg = await navigator.serviceWorker.ready;
  const key = b64ToBytes(publicKey);
  let sub = await reg.pushManager.getSubscription();
  // After the server's keys were replaced, the old subscription can never receive anything: make a new one.
  if (sub && !sameKey(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const r = await call("/api/push/subscriptions", { method: "POST", body: JSON.stringify(sub.toJSON()) });
  return r.ok;
}
function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}
/** After the server's keys were replaced: renew this device's subscription without asking again. */
export async function renewPush(): Promise<void> {
  if (!("serviceWorker" in navigator) || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  const key = await pushKey();
  if (key && !sameKey(sub.options.applicationServerKey, b64ToBytes(key))) await enablePush(key);
}
/** This device's push subscription, if it can have one. Without notification permission there is none, and
 * asking anyway can stall the page in WebKit (desktop WebKit stopped responding after account deletion
 * until the permission check was added, as pushActive already had). */
export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined" || Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}
export async function disablePush(): Promise<void> {
  const sub = await currentPushSubscription();
  if (!sub) return;
  await call("/api/push/subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
  await sub.unsubscribe();
}
export async function pushActive(): Promise<boolean> {
  return !!(await currentPushSubscription());
}
