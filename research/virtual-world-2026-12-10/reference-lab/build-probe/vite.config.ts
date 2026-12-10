import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const gc = (p: string) => fileURLToPath(new URL(`./vendor/green-core/reference-slice/${p}`, import.meta.url));
export default defineConfig({
  resolve: { alias: { "@gc/domain": gc("packages/domain/src/index.ts"), "gc-web": gc("apps/web/src") } },
  build: { target: "es2023" },
});
