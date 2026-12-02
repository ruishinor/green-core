# Green Core — Agent skills qualification and reconciliation

Date: 2026-12-01 (owner assignment). Status: source-pattern review and implementation candidate; actual merge/CI outcomes belong in the PR and current checkpoint, not this historical research record.

## Evidence and correction

The three owner-supplied refreshers (AI Skills Integration and Repository Assessment; AI-assisted development, knowledge architecture and engineering discipline; Independent Audit and Extended Analysis) contain useful patterns but are not implementation evidence. The first claims PRs 21–24 were merged and also both claims bypass of protections and no bypass. The prior direct GitHub status check returned 404 for all four; current inspection before this branch found main 6d97563fc5c93deed05ff608f22845e7c1963d24, protected, with draft PRs 12–17. Existing main docs run [46760506040](https://github.com/ruishinor/green-core/actions/runs/46760506040) and reference validation [46760505849](https://github.com/ruishinor/green-core/actions/runs/46760505849) succeeded. These do not validate this change. Green Core is civilian preparedness, awareness and coordination, not exclusively SAR. Development AI is distinct from operational AI. Repository-specific evidence supersedes earlier reports; their proposed ideas remain inputs.

## Inspected upstream assets

Blob SHA identifies the exact observed file content (not a commit or proof of all transitive rights). Links point to upstream source, which may move. No upstream text, scripts or dependencies have been vendored; original Green Core workflows adapt ideas, not verbatim templates.

| Source and file | Observed blob SHA | Disposition |
| --- | --- | --- |
| [Pstack README](https://github.com/cursor/plugins/blob/main/pstack/README.md) | cbf5488cea9f3bfd850f9bee6afdfab6eb01ebba | Adopt task routing and playbook composition; not full host-specific framework |
| [Pstack bug fix](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/bug-fix.md) | 0e9e734ed6e940a7ac512befb73f03bb7e6a150c | Adapt reproduction, hypothesis narrowing, same-surface proof |
| [Pstack session pickup](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/session-pickup.md) | fcde2b226265e3597b9ca8681864aa7e0868e464 | Adapt resume without repeating completed work; verify inherited claims |
| [Pstack shipping](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/shipping.md) | 8f7e7b9ffbfce6eb81bd0a5eb363a086188d4223 | Adopt dependency-aware merge and current-head evidence; no force pushes or mandatory cloud agents |
| [Pocock README](https://github.com/mattpocock/skills/blob/main/README.md) | f7038f139299985eea6c3e18398dbafb379a0010 | Adopt composability, shared terminology and feedback |
| [Grill with docs](https://github.com/mattpocock/skills/blob/main/skills/engineering/grill-with-docs/SKILL.md) | 62b9efb6f991d1b229adee7506962f13ced0c499 | Adapt consequential clarification; observed file delegates to other skills, not a self-contained interview |
| [Diagnosing bugs](https://github.com/mattpocock/skills/blob/main/skills/engineering/diagnosing-bugs/SKILL.md) | d039541ddd1c46e6ddbd662fe99d49b686fc5e12 | Adapt tight feedback and redaction, no compulsory owner reproduction |
| [TDD](https://github.com/mattpocock/skills/blob/main/skills/engineering/tdd/SKILL.md) | 01eadaa34e7c9a63a67d6dc3cce1cc81b0e49985 | Adapt public-behaviour testing; no routine owner approval of test seams |
| [Glitch Skills README](https://github.com/Glitch-Cat-Club/glitch-skills/blob/main/README.md) | d78f4ca0aaea3a5b6aa619e6ae4a3905dd6104e9 | Adapt walkthrough and learning |
| [Glitch Walk](https://github.com/Glitch-Cat-Club/glitch-skills/blob/main/glitch-walk/SKILL.md) | 020895e7132ff16a988032c3572a37261f5a38f4 | Adapt real code/screen explanation, not installation/scripts |
| [Graph starter README](https://github.com/Glitch-Cat-Club/graph-memory-starter/blob/main/README.md) | 2e031b3510300fd83cc3e326346eb6b28f2ccae3 | Small author-reported experiment; no demonstrated general effectiveness |
| [Graph schema](https://github.com/Glitch-Cat-Club/graph-memory-starter/blob/main/src/schema.sql) | 528d2788cdf70f3629d04c457239419d0b1cb322 | Typed relationships and provenance; original isolated synthetic example instead of imported schema/hooks |

Observed MIT licence files: [Lauren Tan, Pstack](https://github.com/cursor/plugins/blob/main/pstack/LICENSE) blob 6b5400237fdf6545be0b8fae370d6f2fcff8fb25; [Matt Pocock](https://github.com/mattpocock/skills/blob/main/LICENSE) blob f1dd2c09108dde1a5f56097cee8461b3ea834499; [Glitch Skills](https://github.com/Glitch-Cat-Club/glitch-skills/blob/main/LICENSE) and [Graph Memory](https://github.com/Glitch-Cat-Club/graph-memory-starter/blob/main/LICENSE) blob 2483f672216873e9e3ca96769e28d9c55369d7ea. MIT requires preserving copyright/permission notices for copied substantial portions. No public-domain finding or blanket licence/security clearance. Upstream host-specific permissions, installations, dependencies, and additional files are not qualified for execution.

[Agent Skills specification](https://agentskills.io/specification): directory name and metadata describe a skill, loaded on demand; no universal automatic discovery or permission enforcement. [Xu and Yan, arXiv:2602.12430v3](https://arxiv.org/html/2602.12430v3): survey describes progressive disclosure, security risks and open evaluation questions; not proof of Green Core benefit.

## Conclusions and decisions

Adopt portable skill templates, read-only task/context planner, evidence record, existing glossary, review and recovery workflows. Adapt setup into non-destructive onboarding, not another scaffold. Use existing design principles and test real UI; internal learning sessions optional, never publish private work. Synthetic graph is a bounded development experiment, not an authoritative operational asset store. Graph hooks, session harvesting, embeddings, full Pstack installation, externally installed scripts, autonomous agents and live data remain deferred pending qualification. A prepared disabled manifest does not constitute deployment.

## Acceptance and evaluation

Existing docs CI should exercise new local validation (skill metadata, routing paths, graph seed/query, negative cases). Check actual candidate head and post-merge status; never report a completed merge based on this document. Compare on ordinary tasks: fresh-agent pickup, actual bug reproduction, feature review, and graph vs plain text retrieval. Record interventions, missed context, repeated work, escaped defects and actual check scope. No measured productivity or safety claims. If useful, expand selectively; remove overhead where no value. Do not duplicate original research claims as authoritative evidence. Exact owner-supplied refreshers are preserved with checksums and interpretation warnings in the [historical research archive](../research-archive/agent-skills-2026-12-01/README.md).


## Verified implementation outcome

[PR #18](https://github.com/ruishinor/green-core/pull/18) merged at caae45f9462b98ac698ec2ab6d4edb1e10f37275. Candidate [docs CI](https://github.com/ruishinor/green-core/actions/runs/46766737033) passed (job log records five tests OK plus docs link check); [post-merge docs CI](https://github.com/ruishinor/green-core/actions/runs/46766857117) succeeded. Main tree matches candidate tree. No application source or workflow definition changed. Host adoption and comparative evaluation remain outstanding; no production deployment.

## Reconciliation addendum — 2 December 2026

The supplied follow-up assignment explicitly requests standalone playbooks,
command aliases, CSV ingestion and stronger validation. The existing twelve
skills and source audit are retained. The Pstack playbook directory was
re-inspected and contains 22 named templates; the new playbook set maps their
categories to original bounded workflows without importing upstream scripts.
The Agent Skills specification defines file format and optional resources,
not portable command registration or host enforcement. The cited survey
identifies unresolved verification and security challenges.

The new router gates its own layer selection, not external agent tools.
The graph adds the requested third table and CSV ingestion while retaining
the existing no-persistence boundary. Encryption of a future persistent
store and real geospatial resource ingestion remain unqualified. The
deployment example exercises tools only, not an autonomous agent platform.
See [field pilot](../agents/field-pilot.md) for a bounded static application;
independent host effectiveness remains untested. CI results must be obtained
for the actual candidate, not inferred from historical passing runs.
