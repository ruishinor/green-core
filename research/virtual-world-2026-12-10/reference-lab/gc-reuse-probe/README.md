# Green Core reuse probe

Research only. Runs **unmodified** Green Core files from a checkout (default: this repository; override with `GC_ROOT`) headlessly in Node with an in-memory IndexedDB. Nothing is written to the Green Core tree; no application script, CI or deployment uses this.

- `register.mjs`, `hooks.mjs`: resolve `@gc/domain` to `reference-slice/packages/domain/src/index.ts`, and `dexie`, `zod`, `fake-indexeddb`, `@tmcw/togeojson` to this folder's `node_modules`.
- `probe.mjs`: 14 checks (B1–B14), printed as PASS/FAIL; non-zero exit on failure.
- Dependencies are the exact versions Green Core pins: dexie 4.4.7, zod 4.6.7, fake-indexeddb 6.2.8, @tmcw/togeojson 7.1.4.

Run (Node 22.7 or newer; Windows PowerShell works the same):

```bash
cd research/virtual-world-2026-12-10/reference-lab/gc-reuse-probe
npm ci --ignore-scripts
npm run probe
```

`--experimental-transform-types` is needed because `repo.ts` uses a TypeScript parameter property. Recorded run: [../evidence/gc-reuse-probe.txt](../evidence/gc-reuse-probe.txt) (Node 22.23.5, Linux, 10 Dec 2026, 14/14 passed).
