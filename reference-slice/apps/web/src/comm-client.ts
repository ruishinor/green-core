// Client half of communication (GC-ADR-005). Talks to the server's session-protected routes.
// A confirmed command is stored before it is sent and removed only when the server's answer parses as a
// known result; anything else leaves it pending, and a retry uses the same operation id so the server
// answers from its receipt instead of creating a second record. An expired command is never resent:
// it is looked up, and if no receipt exists the person decides.
import { CommResult, InboxResponse, DirectoryResponse, LIMITS, type CommCommand } from "@gc/domain";

export const COMM_ENABLED = import.meta.env.VITE_COMM === "1";
const BASE = (import.meta.env.VITE_GC_API as string | undefined) ?? "";

export class HttpError extends Error { constructor(readonly status: number) { super("http " + status); } }

export interface Session { id: string; name: string }
export interface Group { id: string; name: string; kind: string }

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
export const groups = () => json("/api/workspaces", v => (v as Group[]).filter(g => g.kind !== "personal"));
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
  const sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  const r = await call("/api/push/subscriptions", { method: "POST", body: JSON.stringify(sub.toJSON()) });
  return r.ok;
}
export async function disablePush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await call("/api/push/subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
  await sub.unsubscribe();
}
export async function pushActive(): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(await reg?.pushManager.getSubscription());
}
