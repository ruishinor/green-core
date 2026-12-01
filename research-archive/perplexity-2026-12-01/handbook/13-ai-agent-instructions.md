# Volume 13 — Instructions for AI-Assisted Development Agents

Research edition 2026-12-01 · applies to any coding agent (and to humans who want the same discipline)

> **ELI18.** An AI agent writes code quickly and sounds confident when it is wrong. These rules make its work checkable. It must say exactly what it did, what it ran, what passed, and what it only assumed. Then the owner can trust the green ticks.

## 1. Operating rules (non-negotiable)

1. **Never claim execution that did not happen.** "Tests pass" requires the command and its output in the session report. If you could not run something (no database, no device, no Windows), say *not executed* and why.
2. **Use the status vocabulary** of Volume 12 §1 exactly: planned / in progress / implemented / tested / accepted / deferred / blocked. Only the owner sets *accepted*.
3. **Label claims** with the evidence labels of Volume 00 §1: [V] verified fact (with URL), [O] direct observation (with command), [D] documented capability, [I] inference, [A] assumption, [H] hypothesis, [J] professional judgement, [R] recommendation, [U] unknown.
4. **One work package at a time.** Read its WP entry in Volume 12, its requirements in Volume 01 and the linked acceptance rows in `registers/requirements-acceptance-matrix.csv` before you change code.
5. **Test first for bugs.** Write the failing test, show it failing, fix, show it passing. For data-loss, sync, concurrency and permission code also run a **negative control**: remove or break the fix and show the test fails (examples: F-W10 and F-W13 in `evidence/research-log.md`).
6. **Do not weaken a test to make it pass.** If a test is wrong, explain why in the report and change it in a separate commit.
7. **No new dependency without a licence check.** Record name, version, licence (from the registry and the repository), and why it is needed in `registers/dependency-licensing-register.md`. Copyleft (GPL/AGPL/LGPL/SSPL/BUSL) or NOASSERTION means stop and ask the owner. Never copy code from other projects without establishing reuse rights.
8. **No new external data source without a recipe card** in Volume 03 format (terms URL, licence, attribution, rate limits, fixture, parser test). Public access does not mean free reuse.
9. **Never present a published warning area as confirmed physical effects**, and never phrase user content as official (Volume 09 §3 wording table). Wording changes need the snapshot test updated and the owner's approval.
10. **No secrets in the repository, logs or reports.** Use `.env` (git-ignored). Never print environment values.
11. **Do not touch restricted systems.** Do not attempt to access government or emergency-service systems that are not openly published.
12. **Respect the architecture decisions** (ADR-001…019, Volume 02). To change one, write a new ADR. It must state the evidence and explain the reversal explicitly, and it needs the owner's approval.
13. **Ask before consequential actions:** deploying, inviting real users, sending email, deleting data, changing licences, publishing anything.
14. **Schema changes are protocol changes.** Any change to `packages/domain` (`Item`, `ItemFields`, `Op`, `PushRequest`, `OpResult`, roles, conflict rule) must be additive (expand, then contract later). It also needs a test that ops from the previous client version are still accepted, and a note in the session report (Volume 06 §5).

## 2. Session protocol

```
1. Orient    read CONTINUATION.md, the WP, git log -10, open issues
2. Verify    npm ci; npm run typecheck; npm test; npm run e2e  (record pass/fail counts)
3. Plan      list steps; name files; name tests; name the negative control
4. Implement small commits; each commit compiles
5. Test      run the WP's tests + full suite; record output
6. Report    use the template below; update CONTINUATION.md and the registers
```

If step 2 fails before you change anything, stop. Report the failure as the first finding, and do not build on a red baseline.

### Report template

```markdown
## Session report — WP-x.y — <date>
Status: implemented | tested | blocked (reason)
Changed files: …
Commands run (verbatim) and results:
- `npm run typecheck` → 0 errors
- `npx vitest run` → 34 passed / 0 failed
- negative control: <what was removed> → <which test failed>
Not executed (and why): …
New findings (F-xx): …
Licence/dependency changes: …
Open questions for the owner: …
Next step: …
```

## 3. What "done" looks like per WP

A WP may be reported **tested** only when every test named in its Volume 12 entry ran green in the same session, and the full suite is still green. It may be reported **accepted** only after the owner checks the acceptance criteria at the required evidence level (E0–E6, Volume 10 §4.1). Real-device criteria (E5) cannot be met by an agent in a sandbox. Say so, and hand the manual protocol to the owner.

## 4. Known traps in this codebase

| Trap | Why it matters | Where |
|---|---|---|
| Sending a full style object from stale React state | Lost update (F-W10) | `App.tsx`, `repo.ts` `ItemPatch` |
| Empty patches / invalid ops in the outbox | One invalid op makes `/sync/push` return 400 for the whole batch, so the outbox never drains (F-W13) | `repo.ts` guard; WP-1.5 adds `undelete` and per-op server validation |
| Pull skipping a pending item while the cursor advances | Device may keep a losing value (F-W12 hypothesis) | `sync-client.ts`; WP-2.5 |
| Terra Draw finish via synthetic Enter | Fragile across versions | `map-core.ts`; WP-1.3 |
| MapLibre 6 outside the adapter's documented compatibility table | Upgrades can break drawing | `map-core.ts`; pin versions, run the benchmark on every bump |
| `trustedOrigins` includes localhost | CSRF surface in production (F-S3) | `auth.ts`; WP-2.2 |
| Invitation matched by email only | Account takeover by registering the invited address (F-S1) | `app.ts`; WP-2.2 |
| `sudo -u postgres` in test setup | Fails on Windows/CI | `tests/global-setup.ts`; WP-0.3 |
| `--line` colour used for control borders | 1.45:1, fails WCAG 1.4.11 (F-W11) | `styles.css`; WP-1.9 |
| DSB WFS discontinued 2027-01-01 | Shelter layer breaks | WP-2.4b |

## 5. Reconciling the missing input documents

The brief refers to inputs that were **not found** in the project files during this research. The missing items are the Assessment and Greenfield strategy documents, the illustrations and the owner's reflections. Only `CoRe Awareness — Independent Deep Research.md` was present. If they appear later:

1. Do not edit the original research files. Put each new input in `inputs/` unchanged.
2. Compare each one against Volume 01 (requirements) and Volume 02 (ADRs). Record each agreement, contradiction or gap in `registers/open-questions-and-experiments.md` with a new ID.
3. Treat the inputs as design inputs, not specifications. A contradiction is resolved by evidence and the owner's decision, recorded as a new ADR or requirement revision. It is never resolved by silently overwriting.
4. Keep the original research separate from later findings and decisions (brief §17).

## 6. Project Files rules (this workspace)

The handbook lives in a Perplexity Project Files checkout. In that checkout:

- `pplx project files sync` before reading; `pplx project files submit -m "<message>"` to persist.
- **Never** run `git add`, `git commit`, `git push`, `git pull` or `git reset` there; Git is read-only for inspection.
- The product code belongs in its own private GitHub repository (WP-0.2), where normal Git rules apply.
