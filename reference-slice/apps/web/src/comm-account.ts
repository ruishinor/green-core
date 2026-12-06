// Signed-in state shared by the envelope, the Messages panel and Settings (account, groups, notices).
// Every sign-in and sign-out starts a new epoch; an answer that arrives from an older epoch is dropped, so
// a slow response can never put one account's groups or counts on screen for another account.
import { useSyncExternalStore } from "react";
import type { AttentionResponse } from "@gc/domain";
import * as api from "./comm-client.ts";
import { ct } from "./comm-i18n.ts";
import { announce } from "./ui/announce.tsx";
import { forgetAccess, pruneGroups, purgeGroupJournal, rememberAccess } from "./group-cache.ts";
import { eraseAccountDatabase } from "./account-db.ts";
import { activeGroup, leaveNotice } from "./workspace-context.ts";
import { st } from "./share-i18n.ts";

/** A fresh list of groups from the server: remember it for opening group maps offline, and remove
 * the stored map of any group the account has left or been removed from. */
function groupsChanged(session: api.Session, groups: api.Group[]) {
  rememberAccess(localStorage, { accountId: session.id, groups: groups.map(g => ({ id: g.id, name: g.name, icon: g.icon, role: g.role, generation: g.generation })) });
  void pruneGroups(session.id, groups.map(g => ({ id: g.id, generation: g.generation }))).then(gone => {
    for (const id of [...gone, ...(gone.reset ?? [])]) purgeGroupJournal(localStorage, session.id, id);
    const open = activeGroup()?.id, dropped = open ? gone.discarded?.[open] ?? 0 : 0;
    if (dropped) leaveNotice(st().earlierChangesDropped(dropped));
    if (gone.length) window.dispatchEvent(new CustomEvent("gc-groups-pruned", { detail: gone }));
    if (gone.reset?.length) window.dispatchEvent(new CustomEvent("gc-groups-reset", { detail: gone.reset }));
  }, () => undefined);
}

export interface AccountState {
  /** null until checked; false when no server answers (the app is then private-only and shows nothing extra). */
  reachable: boolean | null;
  session: api.Session | null;
  status: api.Status | null;
  groups: api.Group[];
  invitations: api.Invitation[];
  /** Offers to take over a group (for me to answer) and the one I made (A34). */
  offers: api.OwnershipOffer[];
  attention: AttentionResponse | null;
  epoch: number;
}
let state: AccountState = { reachable: null, session: null, status: null, groups: [], invitations: [], offers: [], attention: null, epoch: 0 };
const subscribers = new Set<() => void>();
function set(patch: Partial<AccountState>) { state = { ...state, ...patch }; for (const f of subscribers) f(); }
const subscribe = (f: () => void) => { subscribers.add(f); return () => { subscribers.delete(f); }; };
export const useAccount = () => useSyncExternalStore(subscribe, () => state, () => state);
export const accountState = () => state;

const signedOut = { session: null, status: null, groups: [], invitations: [], offers: [], attention: null } satisfies Partial<AccountState>;

export async function loadAccount(): Promise<void> {
  if (!api.COMM_ENABLED) return;
  const epoch = state.epoch;
  try {
    const s = await api.currentSession();
    if (epoch !== state.epoch) return;
    // The server says no one is signed in here (signed out elsewhere, ended, or the account deleted on
    // another device, GC-PROD-07): this browser no longer opens the account's group maps without a
    // connection. What it stored stays unreadable here until the same account signs in again.
    if (!s) { forgetAccess(localStorage); set({ reachable: true, ...signedOut }); return; }
    const [status, groups, invitations, offers] = await Promise.all([api.status(), api.groups(), api.invitations().catch(() => []), api.ownershipOffers().catch(() => [])]);
    if (epoch !== state.epoch) return;
    set({ reachable: true, session: s, status, groups, invitations, offers });
    groupsChanged(s, groups);
    if (status.enabled && status.push) void api.renewPush().catch(() => undefined);
    if (status.enabled) await refreshAttention();
  } catch {
    if (epoch === state.epoch && !state.session) set({ reachable: false });
  }
}

let regrouping = false;
let seen: Map<string, { help: number; action: number; unread: number }> | null = null;
export async function refreshAttention(): Promise<void> {
  if (!state.session || !state.status?.enabled) return;
  const epoch = state.epoch;
  try {
    const a = await api.attention();
    if (epoch !== state.epoch) return;
    cue(a);
    set({ attention: a });
    // Joined or removed elsewhere (another device, an owner): bring the list of groups up to date.
    // Compare role and membership generation too: a role changed by an owner keeps the same group id.
    const ids = (xs: { id: string; role?: string; generation?: string }[]) => xs.map(x => `${x.id}:${x.role ?? ""}:${x.generation ?? ""}`).sort().join();
    const comparable = a.groups.every(g => g.role !== undefined) ? state.groups : state.groups.map(g => ({ id: g.id }));
    if (!regrouping && ids(a.groups) !== ids(comparable)) { regrouping = true; void reloadGroups().catch(() => undefined).finally(() => { regrouping = false; }); }
  } catch (e) {
    if (epoch === state.epoch && e instanceof api.HttpError && (e.status === 401 || e.status === 409)) void loadAccount();
  }
}

/**
 * A spoken notice when something new arrives in any group. A tone only for what needs the person
 * (help sounds different); a new ordinary message is announced politely, without sound.
 */
export type Level = "help" | "action" | "unread" | null;
export function levelOf(g: Pick<AttentionResponse["groups"][number], "help" | "total" | "unread">): Level {
  return g.help > 0 ? "help" : g.total - g.unread > 0 ? "action" : g.unread > 0 ? "unread" : null;
}
function cue(a: AttentionResponse) {
  const before = seen;
  seen = new Map(a.groups.map(g => [g.id, { help: g.help, action: g.total - g.unread, unread: g.unread }]));
  if (!before) return; // the first look after opening the app is not news
  const w = ct();
  const was = (id: string) => before.get(id) ?? { help: 0, action: 0, unread: 0 };
  const help = a.groups.find(g => g.help > was(g.id).help);
  const action = a.groups.find(g => g.total - g.unread > was(g.id).action);
  const unread = a.groups.find(g => g.unread > was(g.id).unread);
  const sound = window.localStorage.getItem("gc-comm-sound-v1") !== "0";
  if (help) { announce(w.newHelpIn(help.name), true); if (sound) tone(true); }
  else if (action) { announce(w.newIn(action.name), true); if (sound) tone(false); }
  else if (unread) announce(w.newIn(unread.name));
}
let audio: AudioContext | null = null;
function tone(urgent: boolean) {
  try {
    audio ??= new AudioContext();
    const at = audio.currentTime;
    for (const [i, f] of (urgent ? [880, 660, 880] : [660, 880]).entries()) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, at + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.2, at + i * 0.18 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.18 + 0.16);
      o.connect(g).connect(audio.destination); o.start(at + i * 0.18); o.stop(at + i * 0.18 + 0.17);
    }
  } catch { /* no audio on this device */ }
}

export async function signIn(email: string, password: string): Promise<boolean> {
  const s = await api.signIn(email, password);
  if (!s) return false;
  seen = null;
  set({ epoch: state.epoch + 1, ...signedOut });
  await loadAccount();
  return true;
}
export async function signOut(): Promise<void> {
  set({ epoch: state.epoch + 1, ...signedOut });
  seen = null;
  await api.disablePush().catch(() => undefined);
  // Forget the remembered access after the server has ended the session: other tabs react to the
  // change and ask the server again, which must then answer "signed out".
  try { await api.signOut(); } finally { forgetAccess(localStorage); }
}
/** Browser storage keys that belong to one account (messages waiting to be sent, the chosen message group,
 * help drafts, unsaved drawings on group maps). The personal map and device settings are not among them. */
export function forgetAccountStorage(storage: Storage, accountId: string): number {
  const exact = `gc-comm-group-v1:${accountId}`;
  const prefixes = [`gc-comm-pending-v1:${accountId}:`, `gc-comm-help-to-v1:${accountId}:`, `gc-draft-v1:account:${accountId}:`];
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && (k === exact || prefixes.some(p => k.startsWith(p)))) keys.push(k); }
    for (const k of keys) storage.removeItem(k);
  } catch { /* storage unavailable */ }
  return keys.length;
}
/** The server deleted the account (GC-ADR-005 A30): clear what this browser holds for it — the groups'
 * stored maps and unsent changes, remembered access, account drafts and this device's notification
 * subscription — and show the signed-out state. The personal map is not touched. */
export async function accountDeleted(accountId: string): Promise<void> {
  set({ epoch: state.epoch + 1, ...signedOut });
  seen = null;
  try {
    await (await api.currentPushSubscription())?.unsubscribe();
  } catch { /* the server has already removed the subscription */ }
  forgetAccess(localStorage);
  forgetAccountStorage(localStorage, accountId);
  await eraseAccountDatabase(accountId).catch(() => undefined);
}
/** After joining, leaving or creating a group. */
export async function reloadGroups(): Promise<void> {
  const epoch = state.epoch;
  const [groups, invitations, offers] = await Promise.all([api.groups(), api.invitations().catch(() => state.invitations), api.ownershipOffers().catch(() => state.offers)]);
  if (epoch !== state.epoch) return;
  set({ groups, invitations, offers });
  if (state.session) groupsChanged(state.session, groups);
  if (!regrouping) await refreshAttention();
}

/** Another tab signed out or signed in as someone else: drop what this tab holds and ask again, so a
 * reply that was already on its way cannot put the earlier account's groups back. */
export function followOtherTabs(): () => void {
  const changed = (e: StorageEvent) => {
    if (e.key !== "gc-group-access-v1" && e.key !== null) return;
    let now: string | null = null;
    try { now = e.newValue ? (JSON.parse(e.newValue) as { accountId?: string }).accountId ?? null : null; } catch { /* unreadable: treat as signed out */ }
    if (now === (state.session?.id ?? null)) return;
    seen = null;
    set({ epoch: state.epoch + 1, ...signedOut });
    void loadAccount();
  };
  addEventListener("storage", changed);
  return () => removeEventListener("storage", changed);
}

/** Polls the counts every 15 s while the page is visible, and right away when it comes back. */
export function startAccountPolling(): () => void {
  const stopFollowing = followOtherTabs();
  void loadAccount();
  const tick = () => { if (document.visibilityState === "visible") void (state.session ? refreshAttention() : loadAccount()); };
  const id = window.setInterval(tick, 15_000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", tick);
  return () => { stopFollowing(); window.clearInterval(id); document.removeEventListener("visibilitychange", tick); window.removeEventListener("online", tick); };
}

/** Opens Meldinger on one group, and on one of its records when given (from Settings, A33). */
export const OPEN_COMM_EVENT = "gc-open-comm-at";
export function openCommAt(group: string, record?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_COMM_EVENT, { detail: { group, record } }));
}
