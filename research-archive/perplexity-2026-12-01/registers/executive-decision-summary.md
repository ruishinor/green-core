# Executive Decision Summary

Research edition 2026-12-01 · labels: [V] verified source, [O] observed by running, [D] documented, [I] inference, [J] judgement, [R] recommendation, [U] unknown.

## What Green Core should be

A private, invitation-only, **offline-first map workspace** for civilian preparedness and coordination in a Norwegian community. A person can draw and annotate places, keep them on their own device, and share them with a trusted group. Official MET and NVE warnings appear beside the group's own items, worded as what they are: "provider-defined warning areas", not confirmed effects (P-7). Green Core is not an emergency service, a command system or an official channel. It must say so wherever a user could think otherwise (Volume 01 §1.1).

## Decisions (all reversible except where marked foundational)

| # | Decision | Status | Evidence |
|---|---|---|---|
| 1 | Web-first installable app (PWA); native shell only on a proven need | Accepted; gated by EXP-01/02 on real iOS | Benchmark passes in Chromium and Playwright WebKit [O]; real iOS untested [U] |
| 2 | TypeScript on Node.js LTS; npm workspaces monorepo | Accepted | Typecheck 0 errors (TS 7.0.2) [O]; [Node release schedule](https://github.com/nodejs/Release) [V] |
| 3 | MapLibre GL JS 6 behind `map-core.ts`; Terra Draw only while drawing | Accepted; gated by EXP-03 (low-end Android) | Benchmark 12/12 [O]; MapLibre 6 is outside the adapter's documented compatibility table, so pin versions [O/D] |
| 4 | Regional PMTiles for offline; Kartverket tiles online only | Accepted | Offline start verified [O]; [Kartverket terms](https://www.kartverket.no/api-og-data/vilkar-for-bruk) restrict storing Geovekst z12–20 [V] |
| 5 | IndexedDB via Dexie; item + outbox written in one transaction | Accepted | Migration and lost-update tests [O] |
| 6 | **Foundational:** server-authoritative operation log with field-level, actor-aware conflict detection (not CRDTs) | Accepted | Exactly-once, concurrency and conflict tests; advisory-lock negative control [O] |
| 7 | **Foundational:** PostgreSQL 18 + PostGIS; row-level security in addition to API checks | Accepted | RLS raw-SQL isolation test [O]; Turf/PostGIS 222 pairs agree [O] |
| 8 | Hono + better-auth, invitation-only | Accepted with fixes F-S1–F-S3 before any real user | Server tests [O]; security findings from code review [O] |
| 9 | One EU VM with Docker Compose, Caddy, nightly backups + restore tests | Recommended; **not executed** | Drafts in Volume 11 [J] |
| 10 | Server fetches all third-party APIs; clients never call them (S-1) | Accepted | MET ToS requires identification [V]([MET ToS](https://api.met.no/doc/TermsOfService)) |
| 11 | No project licence chosen yet; permissive dependencies only | Recommended | 124 production packages, all permissive [O] |
| 12 | Sequence M0 → M5 by evidence, not dates | Canonical (Volume 12) | — |

## What is proven, and what is not

Proven by execution in a Linux sandbox on 2026-12-01 [O]: the benchmark interaction (draw an area, semi-transparent style, note, keep using the map, reload, offline start) in three browser profiles; local persistence and migration; exactly-once sync under dropped responses; conflict recording; workspace isolation at the database level; parsing of real MET, NVE and DSB data.

Not proven: physical phones, real iOS Safari, Firefox, Windows/PowerShell commands, Docker, any deployment, legal compliance. Each gap is a named experiment or WP.

## Defects found by building (and their state)

| ID | Defect | State |
|---|---|---|
| F-W10 | Lost update from stale full-style writes | Fixed, regression test, negative control [O] |
| F-W11 | Control borders 1.45:1 contrast (fails WCAG 1.4.11) | Open → WP-1.9 |
| F-W12 | Pull may leave a device with a losing value after a later conflict | Hypothesis from code reading → test-first in WP-2.5 |
| F-W13 | Undo after delete put an invalid op in the outbox, which blocks sync | Partly fixed with tests + negative control [O]; rest in WP-1.5 |
| F-S1 | Invitation matched by e-mail only (no token, no verification) | Open → WP-2.2 (blocks pilot) |
| F-S2 | Existing users added to workspaces without accepting | Open → WP-2.2 |
| F-S3 | `trustedOrigins` always includes localhost | Open → WP-2.2 |

## Next three actions

1. WP-0.2/0.3: create the private product repository from the reference slice, with CI and cross-platform test setup (runbook: `first-session-runbook.md`).
2. WP-1.1: choose the reference low-end Android and an older iPhone; run AT-01…AT-06.
3. Supply the missing inputs (the assessment, the greenfield strategy, the illustrations and the owner's reflections), so they can be reconciled under Volume 13 §5.

## Opposite-preference check

If the owner preferred a native app first, decision 1 would change only if EXP-01/02 show a blocking iOS limitation; the data model and server stay the same [J]. If the owner preferred CRDT-based collaboration, decision 6 would still be recommended for the core item model. Field-level conflicts must stay visible to coordinators, and a merge that silently picks a value hides them [J]. A CRDT could still suit free-text notes later (a new ADR). If the owner preferred a public launch, F-S1–F-S3, the privacy notice and moderation would move from "before pilot" to "before anything", and the M2 pilot would still come first [J].
