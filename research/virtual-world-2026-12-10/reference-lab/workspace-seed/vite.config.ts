import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// In the real workspace: vendor/green-core is a Git submodule and lib/vw-core holds the copied reader.
// Here (research lab) they point at the build probe's pinned worktree and ../vw-core.
const gc = (p: string) => at(`./vendor/green-core/reference-slice/${p}`);
export default defineConfig({
  resolve: { alias: { "@gc/domain": gc("packages/domain/src/index.ts"), "gc-web": gc("apps/web/src"), "vw-core": at("../vw-core/vw-core.mjs") } },
  build: { target: "es2023" },
});
