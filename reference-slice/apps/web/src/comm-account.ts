// Signed-in state shared by the envelope, the Messages panel and Settings (account, groups, notices).
// Every sign-in and sign-out starts a new epoch; an answer that arrives from an older epoch is dropped, so
// a slow response can never put one account's groups or counts on screen for another account.
import { useSyncExternalStore } from "react";
import type { AttentionResponse } from "@gc/domain";
import * as api from "./comm-client.ts";
import { ct } from "./comm-i18n.ts";
import { announce } from "./ui/announce.tsx";

export interface AccountState {
  /** null until checked; false when no server answers (the app is then private-only and shows nothing extra). */
  reachable: boolean | null;
  session: api.Session | null;
  status: api.Status | null;
  groups: api.Group[];
  invitations: api.Invitation[];
  attention: AttentionResponse | null;
  epoch: number;
}
let state: AccountState = { reachable: null, session: null, status: null, groups: [], invitations: [], attention: null, epoch: 0 };
const subscribers = new Set<() => void>();
function set(patch: Partial<AccountState>) { state = { ...state, ...patch }; for (const f of subscribers) f(); }
const subscribe = (f: () => void) => { subscribers.add(f); return () => { subscribers.delete(f); }; };
export const useAccount = () => useSyncExternalStore(subscribe, () => state, () => state);
export const accountState = () => state;

const signedOut = { session: null, status: null, groups: [], invitations: [], attention: null } satisfies Partial<AccountState>;

export async function loadAccount(): Promise<void> {
  if (!api.COMM_ENABLED) return;
  const epoch = state.epoch;
  try {
    const s = await api.currentSession();
    if (epoch !== state.epoch) return;
    if (!s) { set({ reachable: true, ...signedOut }); return; }
    const [status, groups, invitations] = await Promise.all([api.status(), api.groups(), api.invitations().catch(() => [])]);
    if (epoch !== state.epoch) return;
    set({ reachable: true, session: s, status, groups, invitations });
    if (status.enabled && status.push) void api.renewPush().catch(() => undefined);
    if (status.enabled) await refreshAttention();
  } catch {
    if (epoch === state.epoch && !state.session) set({ reachable: false });
  }
}

let regrouping = false;
let seen: Map<string, { help: number; total: number }> | null = null;
export async function refreshAttention(): Promise<void> {
  if (!state.session || !state.status?.enabled) return;
  const epoch = state.epoch;
  try {
    const a = await api.attention();
    if (epoch !== state.epoch) return;
    cue(a);
    set({ attention: a });
    // Joined or removed elsewhere (another device, an owner): bring the list of groups up to date.
    const ids = (xs: { id: string }[]) => xs.map(x => x.id).sort().join();
    if (!regrouping && ids(a.groups) !== ids(state.groups)) { regrouping = true; void reloadGroups().catch(() => undefined).finally(() => { regrouping = false; }); }
  } catch (e) {
    if (epoch === state.epoch && e instanceof api.HttpError && (e.status === 401 || e.status === 409)) void loadAccount();
  }
}

/** A sound and a spoken notice when something new needs the person, in any of their groups. */
function cue(a: AttentionResponse) {
  const before = seen;
  seen = new Map(a.groups.map(g => [g.id, { help: g.help, total: g.total }]));
  if (!before) return; // the first look after opening the app is not news
  const w = ct();
  const help = a.groups.find(g => g.help > (before.get(g.id)?.help ?? 0));
  const other = a.groups.find(g => g.total > (before.get(g.id)?.total ?? 0));
  if (!help && !other) return;
  announce(help ? w.newHelpIn(help.name) : w.newIn(other!.name), true);
  if (window.localStorage.getItem("gc-comm-sound-v1") !== "0") tone(!!help);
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
  await api.signOut();
}
/** After joining, leaving or creating a group. */
export async function reloadGroups(): Promise<void> {
  const epoch = state.epoch;
  const [groups, invitations] = await Promise.all([api.groups(), api.invitations().catch(() => state.invitations)]);
  if (epoch !== state.epoch) return;
  set({ groups, invitations });
  if (!regrouping) await refreshAttention();
}

/** Polls the counts every 15 s while the page is visible, and right away when it comes back. */
export function startAccountPolling(): () => void {
  void loadAccount();
  const tick = () => { if (document.visibilityState === "visible") void (state.session ? refreshAttention() : loadAccount()); };
  const id = window.setInterval(tick, 15_000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", tick);
  return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); window.removeEventListener("online", tick); };
}
