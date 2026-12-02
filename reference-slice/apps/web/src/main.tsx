import { createRoot } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import "./styles.css";
import { App } from "./App.tsx";
createRoot(document.getElementById("root")!).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  // An installed update waits for old tabs; never invoke the returned updateSW.
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true,
    onNeedRefresh: () => window.dispatchEvent(new Event("gc-worker-waiting")) }));
}
