# Build probe — unmodified Green Core files bundled by Vite

Research only. Answers: can a separate workspace bundle Green Core's data layer straight from a pinned checkout, without copying or changing it, and run it in a real browser?

Recorded run ([../evidence/build-probe.txt](../evidence/build-probe.txt), 10 Dec 2026, Linux, Node 22.23.5): TypeScript 7.0.2 typecheck passed (including the imported Green Core files), Vite 8.4.0 bundled 116 modules, and Chromium (pre-installed Playwright) ran the bundle twice: 4/4 checks — item and placement written through Green Core's `repo.ts`, both kept after reload, only the database `gc-vw-forever-v1` exists, no requests outside the local server.

Reproduce (PowerShell or bash):

```bash
cd research/virtual-world-2026-12-10/reference-lab/build-probe
git -C ../../../.. worktree add --detach "$PWD/vendor/green-core" 6bfc86db554167c28785e8acc055d153b2ea82f7
npm install
npm run typecheck
npm run build
npm run check      # needs Playwright with Chromium
git -C ../../../.. worktree remove "$PWD/vendor/green-core"
```

How it works: `vite.config.ts` aliases `@gc/domain` and `gc-web` to `vendor/green-core/reference-slice/...`; `tsconfig.json` mirrors them with `paths`. Bare imports inside Green Core files (`dexie`, `zod`) resolve to this folder's `node_modules` because `vendor/` sits inside it. In the real workspace, `vendor/green-core` is a Git submodule instead of a worktree.
