import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import release from "./release.json";
import hosting from "./hosting-headers.json";
import { headersFor, type HeaderRule } from "./src/hosting-headers.ts";
// The preview server answers with the same header policy as the hosted app,
// so browser tests exercise it (GC-ADR-003).
const hostingHeaders: Plugin = {
  name: "gc-hosting-headers",
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = new URL(req.url ?? "/", "http://preview.invalid").pathname;
      const headers = headersFor(hosting.rules as HeaderRule[], path);
      const setHeader = res.setHeader.bind(res);
      // Static serving may set its own Cache-Control later; the policy wins.
      res.setHeader = ((name: string, value: number | string | readonly string[]) => {
        const policy = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
        return setHeader(name, policy ? headers[policy] : value);
      }) as typeof res.setHeader;
      for (const [k, v] of Object.entries(headers)) setHeader(k, v);
      next();
    });
  },
};
// Development and browser tests only: forward /api to a local Green Core server so the app and the
// API share one origin (session cookie, trusted origin). Hosted builds never set this.
const apiProxy = process.env.GC_API_PROXY ? { "/api": { target: process.env.GC_API_PROXY, changeOrigin: false } } : undefined;
export default defineConfig({
  define:{__GC_VERSION__:JSON.stringify(release.version),__GC_BUILD_DATE__:JSON.stringify(new Date().toISOString().slice(0,10))},
  plugins: [hostingHeaders, react(), VitePWA({
    strategies: "injectManifest", srcDir: "src", filename: "sw.ts", registerType: "prompt", injectRegister: false,
    injectManifest: { globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2}"], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
    manifest: { name: "Green Core", short_name: "Green Core", lang: "nb", start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#1f6f43", icons: [] },
  })],
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, strictPort: true, proxy: apiProxy },
});
