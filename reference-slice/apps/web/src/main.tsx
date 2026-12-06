import { createRoot } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import "./ui/tokens.css";
import "./styles.css";
import { EXERCISE_SESSION_LOCK, workspaceMode, workspaceModeUrl } from "./workspace-mode.ts";
import { t } from "./i18n.ts";
import { enterGroup, groupFromUrl, groupUrl, leaveNotice } from "./workspace-context.ts";
import { COMM_ENABLED, currentSession, groups, status, HttpError } from "./comm-client.ts";
import { adoptGeneration, forgetAccess, rememberedAccess } from "./group-cache.ts";
import { createAccountDatabase } from "./account-db.ts";
import { st } from "./share-i18n.ts";
import { installMenuPressGuard } from "./menu-press.ts";
// The application module reads which map it shows when it loads, so it is loaded only after that is settled.
let loaded: typeof import("./App.tsx") | null = null;
const app = async () => (loaded ??= await import("./App.tsx"));
// Test builds carry a marker in the actual emitted application bundle.
// The production build does not enable this branch.
if (import.meta.env.VITE_E2E === "1")
  document.documentElement.dataset.gcTestGeneration = import.meta.env.VITE_E2E_GENERATION ?? "A";
installMenuPressGuard();
const root = createRoot(document.getElementById("root")!);
const groupId = COMM_ENABLED && workspaceMode(location.search) !== "exercise" ? groupFromUrl(location.search) : null;
if (groupId) void openGroup(groupId);
else if (workspaceMode(location.search) !== "exercise") void app().then(({ App }) => root.render(<App />));
else {
  // Exercise lifecycle actions depend on exclusive ownership by the currently
  // mounted exercise tab. Personal browsing does not acquire this lock.
  let active = true;
  let release: (() => void) | undefined;
  const abort = new AbortController();
  const fallback = (message: string) => root.render(<main className="list">
    <h1>{t.workspaceExercise}</h1><p role="status">{message}</p>
    <a href={workspaceModeUrl(location.href, "personal")}>{t.openPersonalWorkspace}</a>
    <button onClick={() => location.reload()}>{t.retry}</button>
  </main>);
  fallback(t.exerciseWaitingForTab);
  if (!navigator.locks) fallback(t.exerciseLockUnavailable);
  else {
    void navigator.locks.request(EXERCISE_SESSION_LOCK, { mode: "exclusive", signal: abort.signal }, async () => {
      if (!active) return;
      const { App } = await app();
      if (!active) return;
      root.render(<App />);
      await new Promise<void>(resolve => { release = resolve; });
    }).catch(() => { if (active) fallback(t.exerciseLockUnavailable); });
  }
  addEventListener("pagehide", () => {
    active = false;
    try { root.unmount(); }
    finally {
      try { loaded?.closeExerciseDatabase(); }
      finally { if (release) release(); else abort.abort(); }
    }
  }, { once: true });
  // A bfcache-restored exercise document must acquire a fresh lease.
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
}
/** A group's map opens only for a signed-in member, checked with the server; without a connection,
 * only for the account and groups this browser last confirmed (forgotten on sign-out). */
async function openGroup(id: string) {
  const w = st();
  const unavailable = (message: string) => root.render(<main className="list group-unavailable">
    <p role="status">{message}</p><a className="button primary" href={groupUrl(location.href, null)}>{w.backToMyMap}</a></main>);
  root.render(<main className="list"><p role="status">{w.loadingGroup}</p></main>);
  let ctx: Parameters<typeof enterGroup>[0] | null = null;
  // The account the server confirmed in this page load, if it answered that far (GC-ADR-005 A21).
  let confirmed: string | null = null;
  try {
    const session = await currentSession();
    // Signed out according to the server: remembered offline access ends here too (GC-PROD-07).
    if (!session) { forgetAccess(localStorage); return unavailable(w.signInForGroup); }
    confirmed = session.id;
    const [s, gs] = await Promise.all([status(), groups()]);
    const g = gs.find(x => x.id === id);
    if (s.enabled && g) ctx = { id, name: g.name, icon: g.icon, role: g.role, accountId: session.id, generation: g.generation };
  } catch (e) {
    // No answer at all (offline): use what this browser last confirmed. A refusal is final, and so is a
    // different account: once the server named who is signed in, another account's groups never open.
    if (e instanceof HttpError) return unavailable(w.groupUnavailable);
    const known = rememberedAccess(localStorage);
    const g = known?.groups.find(x => x.id === id);
    if (known && g && (confirmed === null || confirmed === known.accountId)) ctx = { ...g, accountId: known.accountId };
  }
  if (!ctx) return unavailable(w.groupUnavailable);
  // A new membership (removed and invited again) starts from an empty local copy: changes queued for the
  // earlier membership are not sent under the new one.
  const db = createAccountDatabase(ctx.accountId);
  try {
    const { discarded } = await adoptGeneration(db, id, ctx.generation);
    if (discarded) leaveNotice(w.earlierChangesDropped(discarded));
  } catch { /* the server still refuses the earlier membership's changes */ }
  finally { db.close(); }
  enterGroup(ctx);
  const { App } = await app();
  root.render(<App />);
}
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  // An installed update waits for old tabs; never invoke the returned updateSW.
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true,
    onNeedRefresh: () => window.dispatchEvent(new Event("gc-worker-waiting")) }));
}
