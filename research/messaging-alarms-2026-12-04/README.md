# Messaging, alerts and assistance — research programme (4 December 2026)

**Historical. Superseded for implementation by [GC-ADR-005](../../docs/04-decisions/GC-ADR-005.md) and the [communication handbook](../../docs/06-handbook/communication.md).** Nothing in this folder is an accepted decision or an instruction; where it differs from the ADR, the handbook or the code, those win. Kept so the reasoning and its corrections can be traced.

| Layer | Folder | What it is |
| --- | --- | --- |
| 1. Original research | this folder (files below) | The first report, handbook and laboratory, as delivered in PR #158 |
| 2. Reconciliation manual | [reconciliation/](reconciliation/) | The later manual that revised layer 1 (welfare checks, wireframes, work packages), with its own historical README |
| 3. Audit | [audit/](audit/) | Twenty findings against layer 2, with probes and their output. Dispositions: [communication audit record](../../docs/08-assurance/communication-audit-2026-12-04.md) |

## Layer 1, as delivered

Original research, preserved as delivered. Not canonical: nothing here is an accepted decision, and no work package is opened by it. Established against `main` at `da1371b87308b7e791faa9967e770725341bfeb7`.

| File | What it is |
| --- | --- |
| [research-report.md](research-report.md) | Deliverable A: research and technical assessment, with adopt/adapt/integrate/investigate/defer/reject dispositions |
| [handbook.md](handbook.md) | Deliverable B: ELI18 development and implementation handbook (phases, work packages, data contracts, tests, draft ADRs) |
| [examples/](examples/) | Dependency-free reference implementations run with Node 22 (`node --test`: 25/25) and an RLS test against throwaway PostgreSQL 16 (34/34) |
| [research-notes/](research-notes/) | The six evidence notes behind both deliverables |

Items marked unverified in the notes and deliverables have not been checked against a source or a real device.
