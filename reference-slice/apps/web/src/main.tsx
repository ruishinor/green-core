import { createRoot } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import "./ui/tokens.css";
import "./styles.css";
import { App, closeExerciseDatabase } from "./App.tsx";
import { EXERCISE_SESSION_LOCK, workspaceMode, workspaceModeUrl } from "./workspace-mode.ts";
import { t } from "./i18n.ts";
// Test builds carry a marker in the actual emitted application bundle.
// The production build does not enable this branch.
if (import.meta.env.VITE_E2E === "1")
  document.documentElement.dataset.gcTestGeneration = import.meta.env.VITE_E2E_GENERATION ?? "A";
const root = createRoot(document.getElementById("root")!);
if (workspaceMode(location.search) !== "exercise") root.render(<App />);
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
      root.render(<App />);
      await new Promise<void>(resolve => { release = resolve; });
    }).catch(() => { if (active) fallback(t.exerciseLockUnavailable); });
  }
  addEventListener("pagehide", () => {
    active = false;
    try { root.unmount(); }
    finally {
      try { closeExerciseDatabase(); }
      finally { if (release) release(); else abort.abort(); }
    }
  }, { once: true });
  // A bfcache-restored exercise document must acquire a fresh lease.
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
}
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  // An installed update waits for old tabs; never invoke the returned updateSW.
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true,
    onNeedRefresh: () => window.dispatchEvent(new Event("gc-worker-waiting")) }));
}
