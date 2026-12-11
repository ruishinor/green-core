# Implementation handbook for candidate opportunities (deliverable L and specifications)

Research record, 10 December 2026. **Nothing here is approved work.** Each specification is ready for an owner or maintainer to approve, change or reject. When approved, implement it as an ordinary bounded change under [AGENTS.md](../../AGENTS.md): task branch, candidate preflight, tests, PR evidence. Re-read the files named below at the current `main` first. This package was written against `6bfc86d`.

How to read each specification: **Core requirements** are what an implementer must do. **Background** explains why, for a student or a new contributor, and can be skipped.

| Spec | Opportunity | Size | When |
| --- | --- | --- | --- |
| S1 | [TAKW-001](opportunity-register.md#takw-001--accept-kmlgpx-that-omits-namespace-declarations) KML/GPX namespace tolerance | ~0.5–1 day | Independent; any time after current corrective work |
| S2 | [TAKW-002](opportunity-register.md#takw-002--test-migrations-against-a-populated-previous-schema) upgrade test from populated schema | ~1–2 days | Before M2 server activation |
| S3 | [TAKW-003](opportunity-register.md#takw-003--back-up-before-applying-pending-migrations-on-a-server) backup before pending migrations | ~0.5–1 day | With M2 server activation |
| S4 | [TAKW-004](opportunity-register.md#takw-004--progress-bounded-retry-and-failure-reason-for-county-downloads) county download progress and retry | ~1–2 days + device check | With county publication |
| S5 | [TAKW-005](opportunity-register.md#takw-005--never-lose-a-post-merge-ci-run-on-main) post-merge run per commit | <1 hour | Any time, after one check |

---

## S1 — Accept KML/GPX that omits namespace declarations

### Core requirements

1. **Verified problem.** `reference-slice/apps/web/src/import-preview.ts` `previewMapXML` refuses a whole file when the browser reports a namespace error. Experiment E1 reproduced this in Chromium for undeclared `xsi:`, `gx:` and arbitrary element prefixes.
2. **Outcome.** Such files import. Genuinely malformed XML, DOCTYPE/ENTITY and files over 2 MiB are still refused.
3. **Change, in one file plus tests.** In `import-preview.ts`:

```ts
// Declare prefixes that a file uses without declaring, so a strict XML parser
// accepts output from tools that omit the declaration. Adds inert namespaces only.
export function declareUndeclaredPrefixes(text: string): { text: string; added: string[] } {
  const used = new Set<string>();
  for (const m of text.matchAll(/<\/?([A-Za-z_][\w.-]*):[A-Za-z_]/g)) used.add(m[1]!);
  for (const m of text.matchAll(/\s([A-Za-z_][\w.-]*):[A-Za-z_][\w.-]*\s*=/g)) used.add(m[1]!);
  const declared = new Set([...text.matchAll(/xmlns:([A-Za-z_][\w.-]*)\s*=/g)].map(m => m[1]!));
  const missing = [...used].filter(p => p !== "xml" && p !== "xmlns" && !declared.has(p));
  if (!missing.length) return { text, added: [] };
  const decl = missing.map(p => ` xmlns:${p}="urn:green-core:undeclared:${p}"`).join("");
  return { text: text.replace(/<(kml|gpx)(\s|>)/, (_a, n, after) => `<${n}${decl}${after}`), added: missing };
}
```

   Parse as today. **Only if** the first parse produced `parsererror`, call `declareUndeclaredPrefixes` and parse once more; if `added` is empty or the second parse still fails, throw the existing "Invalid XML" error. Keep the DOCTYPE/ENTITY check and `boundInput` **before** both parses.
4. **Data contract.** Unchanged: `previewFeatures` output, `ImportReport`, `ItemFields`. The repair never changes feature content.
5. **Errors.** Same user messages as today. No new UI text is required. Do not explain namespaces to the user.
6. **Offline, security, privacy.** Local only; no network. The repair cannot introduce entities or external references.
7. **Accessibility.** No UI change.
8. **Tests.**
   - Unit (`tests/`): the six E1 fixtures (copy from `research/takwerx-transfer-2026-12-10/experiments/e1-kml-namespace/fixtures.mjs` or rewrite) through `declareUndeclaredPrefixes`, and through `previewMapXML` in the browser test.
   - Browser (`e2e/xml-interchange.spec.ts` or a new small spec): import F2 and get two items; import F6 and get the existing invalid-file message. Run on desktop Chromium, mobile Chromium and mobile WebKit (the WebKit run also closes E1's main limitation).
   - Regression: existing GeoJSON, KML and GPX import tests unchanged.
9. **Acceptance criteria.** F2 → 2 items; F3, F5 → 1 item; F1, F4 unchanged; F6 refused; DOCTYPE refused; a 2 MiB file still imports in reasonable time (E1: under 10 ms for the repair).
10. **Non-goals.** Replacing `@tmcw/togeojson`; accepting non-XML; repairing unclosed tags or encodings.
11. **Rollback.** Revert the commit; no stored data depends on it.
12. **Owner decisions.** None; existing P2 import authority covers it.

### Background

XML lets a file shorten long namespace names with a prefix such as `xsi:`, but the prefix must be declared first (`xmlns:xsi="…"`). Some tools write the prefix and forget the declaration. Google Earth tolerates this. Browsers follow the standard strictly and stop. The dfpc-coe CloudTAK project rewrote its whole KML converter to avoid it. Green Core only needs to add the missing declaration and try again.

---

## S2 — Test migrations against a populated previous schema

### Core requirements

1. **Verified problem.** Server tests migrate empty databases only (`tests/global-setup.ts` lines 27–28, `scripts/restore-rehearsal.ts`). A real server upgrades a database that already has rows and Better Auth tables.
2. **Outcome.** CI fails if a new migration cannot be applied to a populated database written by the previous schema, or if old rows stop working.
3. **Design.**
   - `reference-slice/tests/fixtures/upgrade/<level>.sql`: synthetic rows (identities under `example.invalid`) for a chosen schema level, written in the shape that level's code produced. Start with the level the first real server will run. E3's 010 fixture is a working example.
   - `reference-slice/tests/upgrade.test.ts` (Vitest, same database requirements and `GC_ALLOW_TEST_DB_RESET` guard as `global-setup.ts`):
     1. create a fresh database;
     2. apply SQL migrations up to `<level>` using the same per-file transaction and ledger rule as `migrate.ts` (refactor `migrate()` to accept an optional "stop after" name rather than copying the loop);
     3. create Better Auth tables (call the real `getMigrations` once, as `migrate()` does) and load the fixture;
     4. call the real `migrate()` to bring it to head;
     5. assert: ledger complete; fixture row counts unchanged; as `gc_app` with `app.user_id` set, a member still sees their workspace and items (RLS); one behaviour per changed function (E3 used `gc_withdraw_ownership`).
   - Negative control (manual, once): a throwaway migration adding a `NOT NULL` column without default to `items` must make the test fail.
4. **Configuration.** None new; uses the existing test database variables.
5. **Failure behaviour.** A failed upgrade test blocks the PR like any other required check.
6. **Security and privacy.** Synthetic data only. Never load a real dump.
7. **Maintenance rule.** When a migration changes existing tables or functions that existing rows depend on, extend the fixture or its assertions. When no server could still be at an old level, delete that fixture.
8. **Acceptance criteria.** Passes on current `main`; fails on the negative control; runtime under a few seconds (E3: 0.55 s for 001–012 on PostgreSQL 16).
9. **Non-goals.** Down-migrations; testing every historical level; production data.
10. **Rollback.** Delete the test; no product effect.
11. **Owner decisions.** Whether this becomes an M2 exit criterion (see the principal report's owner decision register).

### Background

A migration is usually written and tested against an empty database, but a live server is never empty. Rows written before the change, and tables that already exist, are exactly where upgrades break. The TAKwerx dispatcher plugin keeps a copy of each old database, with data, and tests the upgrade against it on every change.

---

## S3 — Back up before applying pending migrations on a server

### Core requirements

1. **Verified problem.** `deploy/qualification/Dockerfile.api` runs `migrate.ts` on every start (lines 15–16). An upgraded image changes the database before any backup. Migrations are forward-only.
2. **Outcome.** Whenever a start would apply at least one migration, a backup exists first, labelled with the schema ledger and the image revision that wrote it.
3. **Design (`qual.sh`).**

```bash
pending_migrations() {   # names in the new image that the database has not applied
  local applied; applied=$(dc exec -T db psql -U postgres -d greencore -Atc \
    "select name from schema_migrations" 2>/dev/null || true)
  dc run --rm --no-deps --entrypoint sh api -c 'ls apps/server/migrations/*.sql' \
    | xargs -n1 basename | grep -vxF -f <(printf '%s\n' "$applied") || true
}
# in start(): if the database volume exists and pending_migrations is non-empty:
#   backup  (existing function) || die "Backup failed; nothing was changed."
#   write backups/<file>.json: {"pending":[…],"applied":[…],"image":"<revision>"}
```

   `dc`, `backup`, the `db`/`api` services and the `greencore` database are the names in `qual.sh` and `compose.yaml` at `6bfc86d`. The `db` service must be running before the check, and the API must not start until the backup has succeeded. Verify the migrations path inside the API image (`Dockerfile.api`) before relying on the listing. The sketch fixes the order, not the final code.
4. **Failure behaviour.** If the backup fails, do not start the API, so nothing migrates, and print one plain line saying so.
5. **Recovery.** Document in `docs/09-operations/synthetic-qualification-host.md`: to undo an upgrade, stop, `restore` the pre-upgrade dump, start the **previous** image.
6. **Tests.** Extend the restore rehearsal workflow: start image N, seed, add a dummy migration (N+1), start: the dump and metadata exist; restore with image N works.
7. **Acceptance criteria.** As in TAKW-003.
8. **Non-goals.** Provider snapshots, scheduled backups, off-site copies (separate M2 operational decisions).
9. **Owner decisions.** Part of the M2 hosting decision; no separate decision needed if M2 hosting uses `qual.sh`.

---

## S4 — County download: progress, bounded retry and failure reason

### Core requirements

1. **Verified problem.** `offline-basemap.ts` `ensurePartedPack` (lines 86–105) shows no progress, ends the job on the first part failure without a reason, and checks space without headroom.
2. **Outcome.** The person sees how far a download is, a single dropped connection does not end it, and a failure says whether the cause was space, a changed package or the connection.
3. **Contract change.**

```ts
export type DownloadProgress = { partsDone: number; partsTotal: number; bytesDone: number; bytesTotal: number };
export type DownloadFailure = "no-space" | "package-changed" | "network";
// ensurePartedPack(region, pack, allowDownload, onState, onProgress?: (p: DownloadProgress) => void)
// onState("failed") is accompanied by a reason, e.g. via a second callback or a { state, reason } object.
```

4. **Behaviour.**
   - Before downloading: `needed = sum(missing part sizes)`; if `quota - usage < needed * 1.1`, fail with `no-space`, before any request.
   - Per missing part: up to 3 attempts; wait about 2 s, then 6 s, between attempts, only for network errors or HTTP 5xx/429. A digest or size mismatch is **not** retried: report `package-changed` (the build-time digest no longer matches what the host serves).
   - Report progress after each verified part; verified parts are never fetched again (keep current behaviour).
   - Stop the loop when the page is hidden only if the platform requires it (measure on devices first, do not assume).
5. **UI.** Reuse the existing county row: a progress bar with "x of y MB" and plain, task-focused messages, for example "Not enough storage space for this map" or "The map was updated. Try again later". Final wording follows the UI contract and i18n files. No explanatory paragraph by default.
6. **Accessibility.** Progress element with an accessible name and value; announce completion and failure once through the existing announcer; no focus moves.
7. **Tests.** Unit tests with a fake `fetch`: transient failure then success; mismatch; quota short; resume after reload. Browser test: route one part to fail once, then succeed. Physical: Android and iPhone under the M1 offline benchmark.
8. **Acceptance criteria.** As in TAKW-004.
9. **Non-goals.** Background Fetch, download while the app is closed, parallel part downloads.
10. **Rollback.** Revert; the stored parts and cache names are unchanged.
11. **Owner decisions.** None beyond the existing county publication decision, which this depends on.

---

## S5 — Post-merge CI run per commit

1. **Check first.** In Actions, filter Documentation CI by event `push` and branch `main`; look for `cancelled` runs. Record what you find in the PR.
2. **Change.** In `.github/workflows/docs.yml`:

```yaml
concurrency:
  group: ${{ github.event_name == 'pull_request' && format('docs-ci-pr-{0}', github.event.pull_request.number) || format('docs-ci-push-{0}', github.sha) }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}
```

3. **Acceptance.** Two merges to `main` within a minute both get completed runs; a new push to a PR still cancels that PR's older run.
4. **Cost.** More simultaneous runs only during bursts of merges.
5. **Rollback.** Revert the two lines.
