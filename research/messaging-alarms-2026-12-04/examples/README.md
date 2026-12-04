# Handbook examples — Green Core messaging, group alerts and personal assistance

Small, dependency-free reference implementations that accompany
`/home/claude/reports/Green Core messaging and alarms handbook.md`. They are **not Green Core code**
and were **not** added to the repository. They exist so that the formats, rules and state machines in
the handbook can be read, run and checked with nothing but Node and (for the SQL) PostgreSQL 16.

Verified in this sandbox on 4 December 2026 with Node v22.23.5 and PostgreSQL 16.15 (no PostGIS).
Green Core itself requires Node ≥ 24.11 (`reference-slice/package.json`); nothing here depends on a
Node 24 feature.

| File | What it shows | Handbook WP |
| --- | --- | --- |
| `coordinates.mjs` | Decimal degrees, degrees + decimal minutes (DDM, the format Hjelp 113 says AMK receives), WGS84 UTM with the Norway/Svalbard zone exceptions (Krüger series, cross-checked against Snyder), `geo:` URI, map link | WP-1.15 |
| `help-message.mjs` | Phone normalisation to E.164, "Be om hjelp" SMS body (nb/en, exercise prefix, optional one-shot position), GSM-7/UCS-2 segment estimate, `sms:` URIs for RFC 5724/Android and iOS, `tel:` URIs, Web Share data | WP-1.14, WP-1.15 |
| `assistance-state-machine.mjs` | Phase 1 device-only help hand-off state machine (hold-to-activate, countdown-cancel, locating, ready, handedOff — never "sent") and Phase 2 closed-group alert lifecycle (queued → stored → claimed/unanswered → resolved/cancelled/expired) using server time | WP-1.15, WP-4.11, WP-4.12 |
| `group-alert-validator.mjs` | CAP 1.2-modelled private-group alert validator (scope=Private, status Actual/Exercise, msgType Alert/Update/Cancel/Ack, closed event list, 24 h maximum lifetime, no links, no bidi overrides), lock-screen-safe Declarative Web Push payload, RFC 8030 headers, push response classification (404/410 → delete subscription) | WP-4.11, WP-4.9 |
| `ack-ledger.mjs` | Idempotent command handling with canonical-JSON digests (same opId + same payload → original result; different payload → rejected), claim semantics ("Jeg tar den"), latest answer per member, escalation due-time evaluation, seeded PRNG for failure injection | WP-4.12, WP-4.14 |
| `examples.test.mjs` | 25 tests with Node's built-in runner, including a failure-injection run (30 % lost responses, duplicates, reordering) | all |
| `demo.mjs` → `demo-output.txt` | The example outputs quoted in the handbook | all |
| `sql/007_group_alerts.sql` | Proposed append-only migration: `group_alerts`, `group_alert_recipients`, `group_alert_responses`, `member_checkins`, RLS policies, rate-limit and state-guard triggers, retention function | WP-4.10–4.13 |
| `sql/000_stub_from_001_core.sql` | Test-only excerpt of `001_core.sql` (workspaces, memberships, `gc_current_user`, `gc_is_member`, `gc_role`) without PostGIS | test stub |
| `sql/rls-test.sql`, `sql/run-rls-test.sh` → `sql/rls-test-output.txt` | 34 positive and negative RLS checks run as the non-owner `gc_app` role on a disposable cluster, then the retention purge | WP-4.13 |

## Run

```bash
cd /home/claude/reports/handbook-examples
node --test                 # 25 tests, built-in runner, no packages
node demo.mjs               # prints the outputs quoted in the handbook
./sql/run-rls-test.sh       # disposable PostgreSQL 16 cluster in /tmp; deleted afterwards
```

`run-rls-test.sh` creates its own cluster with `initdb` in a fresh `/tmp/gc-rls-*` directory on port
55432 (override with `PG_PORT`, binaries with `PG_BIN`), uses trust authentication on a private Unix
socket only, and removes everything on exit. Never point it at a server holding real data.

## Recorded results (4 December 2026)

- `node --test`: 25 tests, 25 passed, 0 failed.
- `node demo.mjs`: see `demo-output.txt`. The full Norwegian help message with all four position
  formats is 209 GSM-7 septets = 2 SMS parts; the same text with `°` symbols becomes UCS-2 and needs
  4 parts.
- `sql/run-rls-test.sh`: 34 checks passed, then `gc_purge_communications(interval '0 seconds')`
  removed 6 alerts with their recipients and responses (cascade). See `sql/rls-test-output.txt`.

## Limits

- Platform URI behaviour (`sms:` body separator on iOS, multi-recipient forms, standalone-PWA hand-off)
  is encoded from background knowledge and RFC 5724; it must be checked on physical iPhone and Android
  devices (GC-Q07) before release.
- The UTM code is checked against the meridian-arc value at 60° N and against an independent series
  formula; it is not a survey-grade EUREF89 transformation (same caveat as `utm-readback.ts`).
- The SQL was run on PostgreSQL 16 with a stub instead of the real `001`–`006` migrations, because
  PostGIS is not installed here; the repository targets PostgreSQL 18 + PostGIS 3.6. Re-run against the
  real migration chain in the repository's server test setup before accepting.
