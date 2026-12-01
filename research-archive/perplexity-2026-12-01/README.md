# Green Core — Implementation Research and Development Handbook

Research edition 2026-12-01. Green Core is a private, invitation-only, offline-first map workspace for civilian preparedness, situational awareness and coordination in Norwegian communities. It is **not** an emergency service or an official channel.

## How this folder is organised

| Folder | What it is | Rule |
|---|---|---|
| `CoRe Awareness — Independent Deep Research.md` | The original research input from the owner | **Never edited** |
| `handbook/` | Volumes 00–13, the ELI18 development handbook | Research findings; later decisions go into new ADRs / revision notes, not silent edits |
| `registers/` | Decision summary, evidence, OSS, dependencies, data sources, traceability, acceptance, milestones, open questions, first-session runbook, final quality challenge | Machine-readable twins (`.csv`, `.json`) where useful |
| `reference-slice/` | A small, real, tested implementation of the riskiest parts | Reference, not the product (Volume 12 WP-0.2) |
| `evidence/` | Research log, raw API samples, package metadata, screenshots | Raw observations; never edited after recording |
| `CONTINUATION.md` | Where the research stopped and how to continue | Updated at the end of every session |

## Read in this order

1. `registers/executive-decision-summary.md` — one page.
2. `handbook/00-start-here.md` — labels, what was executed, how to read the rest.
3. `handbook/12-canonical-development-programme.md` — the ordered work.
4. `registers/first-session-runbook.md` — the first working session.
5. `handbook/13-ai-agent-instructions.md` — if an AI agent will write code.

## Volumes

| # | Volume |
|---|---|
| 00 | Start Here |
| 01 | Product Specification (GC-R01…R32, GC-A01…A06, principles P-1…P-9) |
| 02 | Reference Architecture and Decisions (ADR-001…019, EXP-01…07) |
| 03 | Data-Source Manual (DS-01…DS-18, bash + PowerShell recipes) |
| 04 | Geospatial and Drawing Cookbook |
| 05 | UI/UX Manual (benchmark interaction) |
| 06 | Domain Model and Persistence |
| 07 | Offline, Synchronisation and Recovery |
| 08 | Collaboration and Coordination |
| 09 | External Awareness and Integrations |
| 10 | Security, Privacy, Licensing and Validation |
| 11 | Deployment, Operations and Maintenance |
| 12 | Canonical Development Programme (M0–M5, work packages) |
| 13 | Instructions for AI-Assisted Development Agents |

## Evidence status in one line

Executed on Linux on 2026-12-01: typecheck 0 errors, Vitest 34/34, Playwright 12/12 in three browser profiles. **Not executed:** physical phones, real iOS Safari, Firefox, Windows/PowerShell, Docker, deployment. No legal-compliance claims.

## Missing inputs

The brief mentions an Independent Research Assessment, a Greenfield Product Strategy, illustrations and the owner's reflections. None of these were in the project files. See `handbook/13-ai-agent-instructions.md` §5 for how to reconcile them when they are added.
