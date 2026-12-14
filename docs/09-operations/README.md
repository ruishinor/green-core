# Operations and recovery

A Vercel web reference-slice deployment exists. This is not evidence of a qualified server, shared workspace or operational release. Keep local clones and independently recoverable backups; synchronisation is not a backup. Store secrets outside Git and restrict real operational data to separately governed application storage.

Review dependency updates through PRs and tests. Do not enable blind auto-merge. Prefer least-privilege workflows, pinned actions and scoped credentials. Preserve licence and ownership records as dependencies and assets are adopted. A future release must meet milestone acceptance and have a rollback path.

Repository-level settings and paid feature availability must be checked in GitHub. No claim of enforced branch rules or security scanning is made here.

[Personal workspace recovery — formats v1–v3](local-workspace-archive.md) is limited to committed local data. See the qualification register for physical-device and shared recovery gaps.

## Runtime guards and hosting portability

See [GC-ADR-003](../04-decisions/GC-ADR-003.md). The reference server exposes `/livez` (process) and `/healthz` (database readiness, 503 when not ready), stops cleanly on SIGTERM/SIGINT within `GC_SHUTDOWN_TIMEOUT_MS`, refuses request bodies over `GC_MAX_BODY_BYTES`, and applies connect, statement and idle-in-transaction limits to its database pools. Invalid numeric settings stop startup. The production refusal and loopback binding are unchanged.

The web app's header and cache policy is `reference-slice/apps/web/hosting-headers.json`. `vercel.json` must match it (tested). For another static host, generate the equivalent rules with `node scripts/hosting-headers.mjs netlify` (also Cloudflare Pages `_headers`) or `node scripts/hosting-headers.mjs nginx` or `caddy`, and serve `dist/` from the web workspace build. Whatever the host, `sw.js`, `index.html` and the manifest must be revalidated on every load, or app updates stall. The next Vercel deployment changes served headers; run the production readback on it before promotion.

A Docker Compose setup for a short-lived synthetic-account host (PostGIS, API with worker, Caddy) is in [synthetic qualification host](synthetic-qualification-host.md). It is for owner qualification with test accounts only, not a release.

## Observed provider state

On 2 December 2026 the connected Vercel project `green-core-web` reported
production-target deployment `dpl_VSKZ5VrBd65vknYWmknUV5Kcdenp` READY,
source revision `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`. This is
provider metadata; alias lookup confirmed the same deployment. No runtime smoke was established. Preserve
existing deployment controls; do not promote an unqualified candidate.

See the [release policy](release-policy.md) for the current quota hold,
consolidated preview and production approval rules.

Later read-only provider reconciliation on 2 December 2026 found alias
`green-core-web.vercel.app` points to READY production-target deployment
`dpl_56wbCC8wjBCHAegYm3Mbz6Hqve7y`, Git source
`d1b814e3b964192b81d42a8b71b93f34e5fc1d11`. This supersedes the earlier
alias observation, not the release policy. No deployment, promotion or
runtime smoke performed by this continuation. The provider quota hold
remains active; current main is newer than that deployment.


## Authorized production deployment — 2 December 2026

The owner explicitly authorized one production attempt. The existing
`green-core-web` Vercel project accepted exactly one Git deployment request
for canonical main `ae4045499211008f27f8210773478e8ff92c6bc0`. The provider
returned deployment `dpl_HbrXPT9rZddAqWj7n9R72exyZrpX`, target production,
READY. Separate alias lookup confirms
[green-core-web.vercel.app](https://green-core-web.vercel.app) points to that
deployment. The prior READY deployment `dpl_56wbCC8wjBCHAegYm3Mbz6Hqve7y`
(source `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`) remains the recorded
rollback target; rollback was not executed.

[Integrated CI 46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143)
passed all five jobs, 77 integration and 48 emulated browser tests, both
audit steps (full tree zero findings). Its tested virtual merge
`e9f9d7ef7df1c117dfe0cbb301d66652ed7624ae` and the deployed commit
share exact tree `1f9dc19944d45e318f15b6cfc734b7f725407375`. Post-merge
[46850528847](https://github.com/ruishinor/green-core/actions/runs/46850528847)
was in progress at release request; the required PR gate had passed.
Provider build logs confirm the web workspace build and verified map
fixture of 4,623,647 bytes with SHA-256
`c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9`.
Vite chunk-size and deprecated build-option warnings were reported, not
build errors.

Provider READY, alias, source and build-log verification are not an
independent live HTTP or browser smoke. Direct web retrieval was unavailable
and the local network could not resolve the alias; live headers, served
asset digest, interaction and offline restart remain unverified. The
intermittent WebKit cache continuity issue remains under investigation;
the positive browser suite does not exclude an online map repair. No
server deployment, operational sharing, live external source, real member
data or new access authorization. The release is a bounded web reference
slice, not operational acceptance. No further provider write authorized
by the one-attempt instruction.

### Public production readback

The explicit [production readback workflow](../../.github/workflows/production-readback.yml)
does not deploy, sign in, access a shared server or use real data. It reads
the fixed public alias, records selected response headers, checks the
fixture byte count/digest and HTTP Range, and exercises a synthetic personal
task and offline restart in disposable desktop Chromium and mobile WebKit
contexts using the public UI (no test hooks). The first PR may trigger this
exercise; routine PRs do not. Subsequent approved runs use manual dispatch.

Compare the fixture manifest against the intended deployed source and
record the provider alias/source before and after the run. A successful
run qualifies only these public surfaces at the observed deployment.
Missing security headers, unexpected requests and browser failures require
disposition; physical devices, real shared accounts and server restore
remain separate gates. No credential or real operational data is needed.

Observed on 2 December 2026: [run 46884483397](https://github.com/ruishinor/green-core/actions/runs/46884483397) passed public HTTP checks but both browser profiles timed out at the exact title locator. [Corrected run 46885477747](https://github.com/ruishinor/green-core/actions/runs/46885477747), head `92c72428c86f758bb2ff762f3ac828bdfeae9c1d`, passed HTTP checks and synthetic local task creation, offline restart and zero unexpected requests in both desktop Chromium and emulated mobile WebKit. Alias re-read after the run remained deployment `dpl_HbrXPT9rZddAqWj7n9R72exyZrpX`, deployed source `ae4045499211008f27f8210773478e8ff92c6bc0`. Root and service worker HTTP 200, basemap 4,623,647 bytes matching manifest digest, Range 206. Root HSTS present; CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy absent. The earlier unverified-runtime statement above describes the original release attempt and is superseded only for the observed surfaces. Security hardening, physical-device acceptance, server restore, real identity and shared-session acceptance remain open. No deployment requested.

On 2 December 2026, provider readback again mapped the public alias to
`dpl_HbrXPT9rZddAqWj7n9R72exyZrpX` at `ae4045499211008f27f8210773478e8ff92c6bc0`.
The shell and service worker returned HTTP 200. The 4,623,647-byte basemap
matched the pinned SHA-256, and the 127-byte Range response matched its
leading bytes. An isolated emulated WebKit browser saved a synthetic local
task, loaded it after an offline restart and observed zero unexpected HTTP
requests. [Hosted readback](https://github.com/ruishinor/green-core/actions/runs/46907125404)
also passed public HTTP, exact map and Range checks and persisted the synthetic
task offline in desktop Chromium and emulated mobile WebKit. Both profiles
reported zero unexpected requests. This evidence applies to that deployed
revision.

## Hosted validation execution incident — 2 December 2026

The required GitHub Actions workflow initially failed before runner assignment. Hosted execution resumed after the repository became public. Historical evidence:
- [Previously successful run 46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128): assigned hosted runners and actual steps for all applicable jobs.
- [Documentation candidate 46886113511](https://github.com/ruishinor/green-core/actions/runs/46886113511), [P0 46888469120](https://github.com/ruishinor/green-core/actions/runs/46888469120) and [graphical geometry 46890835499](https://github.com/ruishinor/green-core/actions/runs/46890835499): failed jobs report runner ID zero, empty runner name, zero steps; intake skipped. Commit check-run metadata reports one annotation per failed check but does not expose its message. The job logs/annotation detail are not available through the current connector. This is an execution/provisioning failure boundary, not an application-test result. The P0 candidate did not change workflow files or dependencies.
- GitHub's [status history](https://www.githubstatus.com/history) on 2 December showed a Copilot provider incident resolved at 12:53 UTC, not a reported Actions incident explaining this repository's continued failures. A private-repository budget/payment restriction is plausible under [GitHub's compute billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) and [budget policy](https://docs.github.com/en/billing/how-tos/set-up-budgets); the actual account condition is not established.

Recovery: inspect the specific [failed job annotation](https://github.com/ruishinor/green-core/actions/runs/46888469120/job/143485799180) in GitHub's signed-in interface; record the exact message without credentials or account/payment details. If billing or budget is indicated, the billing owner checks usage, applicable budgets with stop-usage enabled, payment status and the account's billing cycle. Do not change budgets, payment methods, visibility or runner infrastructure without explicit authorization. If a provider incident or account restriction is not explained by those checks, escalate to GitHub Support with run/job IDs and timestamps. Resume with one consolidated candidate at the current main base after the condition changes; confirm an assigned runner and actual steps, then complete the existing required gate and post-merge verification. Do not treat a rerun request or zero-step failure as validation. Keep protections unchanged and avoid repeated competing validation attempts while the underlying condition persists.

Local isolated validation is useful for defect investigation when a qualified checkout and dependencies are available, but cannot satisfy the strict hosted required gate. At observation the development container cannot resolve github.com; there is no local checkout. No cost or runner changes made.

## Closed-community pilot governance and reference boundaries

See the [privacy and participation draft](closed-community-pilot.md), [reference membership audit](reference-membership-audit.md) and [shared snapshot reference](reference-shared-snapshot.md). These are not permission to operate a shared service.


## Second explicitly authorized production release — 2 December 2026

Owner explicitly authorized an exception to the quota hold. Exactly one production request accepted for main `98175969ee54b2df17f72caf6b3b76cc74a6902b`, existing project `green-core-web`. Vercel returned `dpl_7z1J5UcswnwuXeEt5rgmCJLpuJaq`; subsequent independent deployment and public alias lookups both returned READY and the intended SHA. [Public site](https://green-core-web.vercel.app). Previous READY production deployment `dpl_HbrXPT9rZddAqWj7n9R72exyZrpX` at `ae4045499211008f27f8210773478e8ff92c6bc0` is the recorded rollback target; no rollback executed. No billing, configuration, source or server activation changes.

Pre-release [integrated post-merge CI](https://github.com/ruishinor/green-core/actions/runs/46913081110) passed all five jobs, including 214 browser passes and two skips directly observed in logs. Comparison f0d52ad..98175969 contains only documentation and production-readback workflow changes; [current main CI](https://github.com/ruishinor/green-core/actions/runs/46921363704) passed. Provider logs confirm @gc/web build, pinned basemap 4,623,647 bytes SHA-256 `c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9`, npm cache-dir and Vite chunk-size warnings (not errors). Runtime error/fatal log query returned no groups at observation; not a client-side smoke test. Local HTTP readback failed DNS resolution; fresh live HTTP, served asset digest, headers and browser offline restart require separate production-readback workflow execution. Existing readback evidence applies to the older production revision only. Physical-device, regional package and shared pilot authorization remain outstanding. This release is the web reference slice only. Exception consumed; no additional deployment request authorized.

## Owner-approved production release — 4 December 2026

Owner instruction, 4 December 2026 14:42 Oslo: "Merge mergeable, push to production accordingly." PR #153 (offline county maps in verified parts, GC-ADR-004; production catalog empty, hosting postponed) merged at `136d8e6`; PR #154 (decluttered screens) merged at `d04ba4b`. Post-merge [Documentation CI 47356253893](https://github.com/ruishinor/green-core/actions/runs/47356253893) on `d04ba4b472169e1125ec7a35a38a19dacc17a2cf` passed all five jobs. One production request for that SHA, project `green-core-web`: `dpl_8i72jbbgYjaS5AH2KPWv5Fi3jycA`, READY, aliases include `green-core-web.vercel.app`, no alias error. Readback through the Vercel connector (this session's network cannot reach vercel.app directly): `/` and `/sw.js` return 200 with `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, the CSP and Permissions-Policy from `hosting-headers.json`; `/sw.js` contains the parted-package range handler and an empty county catalog. Not checked live: rendering, online map tiles and offline restart (covered by the post-merge browser suite, not by a live smoke). Rollback: previous production `dpl_6h3hv9AvB4cosLQLmK7tCBNPt6x1` (main `ea5b5ba`).

## Production alias readback – 8 December 2026

Read-only Vercel deployment lookup by `green-core-web.vercel.app` returned READY production deployment `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ`, project `green-core-web`, source `da1371b87308b7e791faa9967e770725341bfeb7` (PR #157), alias present and alias error null. This supersedes the older observed provider revision as current metadata, not the earlier historical release evidence. Current main at readback `a09402516ca7156672f29cb7a0aef288bbe02671` is newer. No fresh live rendering, HTTP, offline restart, source or physical-device smoke performed; no provider writes, promotion, server activation or release authorization. Existing holds remain; production deployment is not operational qualification.

## Production deployment readback – 10 December 2026

Read-only Vercel deployment listing for `green-core-web` again returned latest READY production deployment `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` at `da1371b87308b7e791faa9967e770725341bfeb7` (#157); no later deployment exists. Main is `574bbe0` (#177). Provider metadata only; no live smoke, provider write or release authorization. Hosted CI is currently blocked by an Actions billing/spending-limit allocation (see the [checkpoint](../10-roadmap/checkpoint.md)); no release could be qualified even if requested.

## Owner-approved M1 candidate release – 14 December 2026

Owner decision 14 December 2026: "Release main after #185 merges". #185 merged as `3c64b6ed27f0ebc3828f1605fe7b361bcb6ab83e`; post-merge [Documentation CI 48702052555](https://github.com/ruishinor/green-core/actions/runs/48702052555) passed all nine jobs. One production request for that SHA, project `green-core-web`: `dpl_569twkFqhB6TYah7Jo1CkLcMDdtP`, READY, aliases include `green-core-web.vercel.app`, alias error null. Readback through the Vercel connector (this environment cannot reach vercel.app directly): `/` returns 200 with `Cache-Control: no-cache`, HSTS, the CSP, `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`; `/sw.js` returns 200, `no-cache`, precaches the same `index-CYmopK1F.js` and `index-2pvBWxj2.css` that `/` references, and carries the Norway overview, the parted-package range handler and an empty county catalog. Hosted Actions were refused for a billing/spending-limit problem until the owner fixed it the same evening. The [production readback workflow](../../.github/workflows/production-readback.yml) on main then passed HTTP and assets but failed both browser profiles: its browser step still used the old perspective buttons and editor label, and counted the online Norway map's tile reads as unexpected traffic. The step now uses the perspective tabs, "Valgt element" and "Lagre", and allows only GET to the fixed tile providers in `map-sources.ts`; API calls, writes and every other origin still fail it. [Run 49368340339](https://github.com/ruishinor/green-core/actions/runs/49368340339) (attempt 2; attempt 1 timed out installing system packages from a slow Ubuntu mirror) passed against the released site: root, service worker and Lillestrøm basemap (4,623,647 bytes, digest matching, Range 206), and in desktop Chromium and emulated iPhone 15 WebKit a synthetic local task, offline restart and zero unexpected requests (16 and 9 map tile reads). Emulated browsers only; physical devices remain the owner procedure. Rollback: previous production `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` (#157, `da1371b`). No configuration, billing, domain or server changes.
