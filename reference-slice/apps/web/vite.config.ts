import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import release from "./release.json";
export default defineConfig({
  define:{__GC_VERSION__:JSON.stringify(release.version),__GC_BUILD_DATE__:JSON.stringify(new Date().toISOString().slice(0,10))},
  plugins: [react(), VitePWA({
    strategies: "injectManifest", srcDir: "src", filename: "sw.ts", registerType: "prompt", injectRegister: false,
    injectManifest: { globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2}"], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
    manifest: { name: "Green Core", short_name: "Green Core", lang: "nb", start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#1f6f43", icons: [] },
  })],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
