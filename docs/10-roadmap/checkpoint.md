# Current checkpoint — GC-M0-R

Date: 2026-12-01. Canonical main at intake: a92661626a2bd6491c380e0bb695a500483fb1e3. Controlled research integration candidate on [draft PR #7](https://github.com/ruishinor/green-core/pull/7), not accepted or released.

- Research: 14 volumes, reference slice and supporting registers received; selected originals archived separately.
- Candidate source and lockfile: imported under reference-slice/. Evidence and manifests: research-archive/intake-2026-12-01/. Candidate archive SHA-256 4aec60374ccb3c3fb119f5da6abab337ab05f237100dd1699d258bf87ca1e6bd.
- Executed: seven isolated probes passed; original negative controls failed; syntax parse only. Offline fixture assembler matched original and rejected corrupt part. See [intake record](../02-research/intake-2026-12-01.md).
- Pending: full CI reproduction with Node 26, disposable PostgreSQL/PostGIS, typecheck, Vitest, build, Playwright and advisory audit; actual device and licensing qualification. Research decisions are not owner-accepted.
- No production deployment or real community exposure. Production startup blocked, loopback only.

Next: retrieve PR #7 validation results, repair failed checks, reconcile candidate decisions against accepted Green Core scope and record the tested revision. Complete remaining local integrity/UX and narrow synthetic collaboration in dependency order. Merge only after appropriate checks and review. Continue independent work if individual dependencies remain blocked.
