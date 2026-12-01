# **Green Core — AI-assisted development, knowledge architecture and engineering discipline**

## **1. Executive assessment**

The most valuable finding from the research into Poteto’s Pstack, Matt Pocock’s Skills and Glitch Cat Club is not that Green Core should adopt another AI framework.

It is that our proposed development methodology would benefit from an explicit **engineering execution layer** between the project knowledge base and the AI agents performing development.

Our existing plan addresses where knowledge should reside, how it should be structured, how decisions should be preserved and how agents should progressively retrieve relevant information.

The additional research addresses a complementary problem:

**What should an agent actually do with that knowledge, in what sequence, under which constraints, and with what evidence before declaring a task complete?**

These are different problems.

**Owner intent and product objectives**

Purpose, requirements, constraints and priorities

**Knowledge architecture**

What the agent needs to know

Specifications, decisions, research, contracts and current state.

**Engineering methodology**

What the agent needs to do

Skills, playbooks, investigation, implementation and verification.

**AI-assisted execution**

Inspect → understand → implement → verify

**Evidence and project continuity**

Working implementation, test results, decisions and updated project state

The proposed direction is therefore evolutionary rather than a replacement of our previous plan.

Retain the Git-centred knowledge architecture, portable Markdown, progressive context loading, project-specific instructions and evidence-based development. Extend these with carefully selected engineering skills, task-specific workflows, verification requirements and mechanisms for reducing recurring owner intervention.

The principal objective should be **greater agent independence without a corresponding loss of owner control, engineering quality or project understanding.**

## **2. Important corrections to the supplied research**

Before incorporating the findings, several aspects of the report need to be corrected or qualified.

| Report assumption or conclusion                                                     | Independent assessment                                                                                                                                                             |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Green Core is a Norwegian SAR coordination project.                                 | Incorrectly narrow. Green Core is a civilian geographic preparedness, situational awareness and practical coordination product. SAR is a related domain, not its defining purpose. |
| Green Core will probably make limited use of AI.                                    | Inconsistent with our intended AI-assisted development methodology. Development-time AI use and operational product AI use must be treated separately.                             |
| Green Core has no licenses.                                                         | Incorrect as a legal premise. Private, non-commercial use does not eliminate applicable dependency, software, content or data licensing obligations.                               |
| Existing ADRs and AGENTS.md rules are already established.                          | Their existence and contents have not been established by this report. Our proposed repository architecture should not be mistaken for implemented infrastructure.                 |
| A full multi-agent development workflow should probably be avoided.                 | Premature as a categorical conclusion. Selective multi-agent execution may be valuable, particularly for independent verification and architectural investigation.                 |
| A knowledge graph for AI assistants implies a useful operational resource database. | These are fundamentally different systems with different information models, purposes and risks.                                                                                   |
| The simulated stakeholder perspectives reached consensus.                           | These are analytical perspectives generated within the report, not independent stakeholder consultations or empirical consensus.                                                   |
| Repository popularity supports engineering effectiveness.                           | GitHub stars indicate attention and adoption interest, not demonstrated improvements in software quality.                                                                          |

These corrections materially affect the recommendations.

In particular, the report underestimates the relevance of AI-agent engineering workflows to Green Core because it incorrectly assumes that our intended AI usage is limited.

Conversely, it overextends several development-tool concepts into operational field coordination, where their relevance is much less established.

We should primarily investigate these systems as **tools and patterns for building Green Core**, not as capabilities that Green Core itself must contain.

## **3. What the original projects actually contribute**

I checked the current upstream documentation for the three projects rather than relying exclusively on the supplied report.

There are several particularly relevant findings that the report either missed or understated.

**Poteto’s Pstack**

Best contribution: structured agent execution.

- Task-to-playbook routing
- Evidence-based investigation
- Independent review
- Analysis of unintended consequences
- Session recovery and handovers
- Autonomous execution with completion conditions

Pstack already documents support for Claude Code in addition to Cursor, although several platform-specific capabilities do not carry over.

[Upstream documentation](https://github.com/cursor/plugins/tree/main/pstack?utm_source=chatgpt.com)&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+2



**Matt Pocock’s Skills**

Best contribution: software engineering fundamentals adapted to AI agents.

Particularly relevant current skills include:

- `/grill-with-docs` — requirements and shared terminology
- `/tdd` — test-driven development
- `/diagnosing-bugs` — disciplined diagnosis
- `/to-spec` — specification development
- `/improve-codebase-architecture` — maintainability assessment

The shared-language mechanism is especially relevant to our proposed knowledge architecture.

[Upstream repository](https://github.com/mattpocock/skills?utm_source=chatgpt.com)&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



**Glitch Cat Club**

Best contribution: practical experiments in agent memory, retrieval and context injection.

Its Graph Memory Starter distinguishes ordinary semantic retrieval from explicitly modelled relationships. It also includes mechanisms for recording session digests and injecting retrieved context into subsequent prompts.

The repository provides a small, author-reported comparative evaluation. This is useful experimental evidence, but not sufficient to establish effectiveness across large or heterogeneous projects.

[Graph Memory Starter](https://github.com/Glitch-Cat-Club/graph-memory-starter?utm_source=chatgpt.com) · [Other projects](https://github.com/Glitch-Cat-Club?utm_source=chatgpt.com)

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1

The three approaches address different failure modes.

| Approach              | Principal problem addressed                                                               |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Pstack                | Agents execute work inconsistently or incompletely.                                       |
| Pocock                | Agents misunderstand requirements or produce poorly engineered software.                  |
| Glitch Cat Club       | Agents forget, overlook or fail to retrieve relevant knowledge.                           |
| Our existing approach | Project knowledge becomes fragmented, contradictory or dependent on particular platforms. |

These are largely complementary.

None provides sufficient evidence that installing the entire framework will necessarily improve Green Core.

## **4. Actual Green Core repository context**

I performed a read-only inspection of the current private Green Core repository and the separate repository-governance project.

This materially changes the assessment: **much of our earlier proposed knowledge architecture is already implemented at repository level.**

The project is no longer merely an empty greenfield concept.

### **Confirmed existing foundations**

Private Git repository

Standing AGENTS.md instructions

Canonical Markdown knowledge structure

Project knowledge index

Knowledge-authority specification

Accepted knowledge-architecture ADR

Separate original research archive

Fourteen-volume research handbook

Revision-linked development checkpoint

Documentation validation

Reference application with integration and browser tests

Dependency and CI validation workflows

Sources: [Green Core repository](https://github.com/ruishinor/green-core?utm_source=chatgpt.com), [AGENTS.md](https://github.com/ruishinor/green-core/blob/main/AGENTS.md?utm_source=chatgpt.com), [knowledge authority](https://github.com/ruishinor/green-core/blob/main/docs/03-architecture/knowledge-authority.md?utm_source=chatgpt.com), [GC-ADR-001](https://github.com/ruishinor/green-core/blob/main/docs/04-decisions/GC-ADR-001.md?utm_source=chatgpt.com), [project index](https://github.com/ruishinor/green-core/blob/main/docs/index.md?utm_source=chatgpt.com).

### **Current development evidence**

Inspected main branch · 1 December 2026

## **GC-M1**

Local integrity

Regression probes

# **7**

Integration tests

# **41**

Browser tests

# **12**

Counts recorded in the repository checkpoint for the reviewed implementation candidate. I did not independently rerun these tests.

Post-merge reference validation

Successful

Latest documentation CI

Successful

Physical-device qualification

Outstanding

Production release acceptance

Outstanding

Sources: [Development checkpoint](https://github.com/ruishinor/green-core/blob/main/docs/10-roadmap/checkpoint.md?utm_source=chatgpt.com), [post-merge application validation](https://github.com/ruishinor/green-core/actions/runs/46745779823?utm_source=chatgpt.com), [latest documentation CI](https://github.com/ruishinor/green-core/actions/runs/46746257153?utm_source=chatgpt.com).

The current main revision observed was `d0a154f9`. The successful post-merge application validation was associated with implementation revision `376da79a`, not that later revision.

### **A concrete example of the knowledge problem we are discussing**

The existing research-intake document still describes integrated validation as pending and directs the reader to investigate PR number 7.

The current checkpoint records that PR numbers 7 and 8 have already merged.

The workflow history establishes that post-merge validation subsequently succeeded, while the checkpoint still identifies it as outstanding.

This is not a catastrophic documentation defect. Historical intake records can legitimately describe their original state.

However, it demonstrates exactly why our progressive context-loading approach needs mechanisms for **freshness, authority, supersession and reconciliation with live repository evidence**.

An agent reading only the original intake document could repeat completed work. An agent reading only the checkpoint might unnecessarily investigate an already successful CI run.

Another important observation: the archived Perplexity Volume 13 contains instructions applicable to its original research environment, including prohibitions on normal Git operations and assumptions about accepted architecture decisions. Those instructions must not override Green Core's current canonical AGENTS.md.

This is a real example of context-dependent instructions becoming inappropriate when transferred between environments.

The practical implication is that we should improve the operation of our existing architecture, not initiate another large knowledge-management design exercise.

The comparison between the two revisions also confirms that the intervening changes concerned the README, checkpoint and brand assets. No files in the reference application changed. There is therefore no evident reason to repeat the entire application test suite solely because of those documentation changes.

[Revision comparison](https://github.com/ruishinor/green-core/compare/376da79aa231af3a03382e6d2b6f88ca2cb75ce2...d0a154f942673c12e6470a0fbd511fd19f6b4241?utm_source=chatgpt.com)

## **5. Progressive context loading — retain and extend**

Our initial approach is well justified. I would retain all five levels but distinguish between two parallel dimensions: project knowledge and procedural knowledge.

The official Agent Skills specification already implements a related concept called progressive disclosure. An agent initially receives skill names and descriptions, loads the full instructions when relevant, and retrieves supporting scripts and references only when needed.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://agentskills.io\&sz=32)

Agent Skills



This is particularly encouraging because we do not necessarily need to invent a proprietary mechanism.

### **Proposed Green Core context architecture**

Two complementary context-loading mechanisms

**Project knowledge**

**Procedural knowledge**

Level 0

AGENTS.md

Stage 0

Standing engineering rules

Level 1

Current milestone and revision

Stage 1

Task classification

Level 2

Requirements and contracts

Stage 2

Relevant skill or playbook

Level 3

Code, tests and evidence

Stage 3

Execution and verification tools

Level 4

Historical research

Stage 4

Specialist methods and references

**Task-specific working context**

Only the knowledge, instructions and tools needed to complete the current assignment.

**Implementation and verification**

Results become evidence for subsequent tasks.

The levels should be treated as retrieval priorities, not a rigid sequential pipeline. An agent investigating a defect may need to inspect the implementation immediately, before it can identify which architectural documents are relevant.

### **What is missing from the original model?**

| Additional mechanism     | Purpose                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| Task classification      | Identify whether the assignment is investigation, implementation, review, diagnosis or research. |
| Context routing          | Locate the relevant project knowledge and procedural instructions.                               |
| Authority resolution     | Prevent historical proposals from overriding accepted decisions.                                 |
| Freshness verification   | Establish whether documents still correspond to current implementation.                          |
| Completion criteria      | Define what the agent must demonstrate before finishing.                                         |
| Context handover         | Allow another agent to continue without rebuilding all previous understanding.                   |
| Recurring-error feedback | Convert demonstrated mistakes into improved tests, instructions or tools.                        |

These additions do not require a database, additional subscription or custom AI orchestration platform.

Most can initially be implemented through Markdown, Git, existing search capabilities and small deterministic validation scripts.

## **6. Skills, playbooks, instructions and enforcement**

One of the most useful conceptual distinctions from this research is between four mechanisms that are easily conflated.

| Mechanism            | Question answered                              | Green Core example                                                 |
| -------------------- | ---------------------------------------------- | ------------------------------------------------------------------ |
| Standing instruction | What must always be respected?                 | Never treat official warning geometry as verified physical impact. |
| Skill                | How should a particular task be performed?     | Diagnose a persistence defect.                                     |
| Playbook             | In what sequence should a larger task proceed? | Reproduce, diagnose, fix, verify and review a bug.                 |
| Quality gate         | What can be objectively enforced?              | A required test must pass before merging.                          |

A fifth category is ordinary project knowledge: specifications, architecture, terminology and current state.

### **ELI18 explanation**

Think of developing Green Core as maintaining a workshop.

The repository is the workshop itself. Documentation explains the equipment and what we are building. AGENTS.md contains the standing workshop rules. Skills teach someone how to perform a specific job. Playbooks organise several jobs into a coherent process. Quality gates prevent certain defective work from progressing.

Adding more instruction manuals does not necessarily make the workshop safer.

The important thing is ensuring that the right instructions are available when needed, and that important requirements can be objectively checked.

This is where Pstack and Pocock complement our previous plan.

## **7. Proposed execution model**

Rather than requiring the owner to manually invoke numerous slash commands, I recommend that agents learn to classify ordinary requests automatically.

### **Illustrative task routing**

Fix a bug

Build a feature

Investigate an issue

Resume development

Review a change

Agent's execution sequence

1. Inspect current revision and reproduce the problem
2. Identify the root cause
3. Implement the smallest justified correction
4. Run regression and relevant integration checks
5. Report evidence and remaining limitations

**Owner involvement**

Only if intended behaviour is ambiguous or the correction requires a consequential decision.

The owner should not need to understand the particular implementation of every skill, remember its command name or repeatedly specify which engineering checks are necessary.

If the owner says:

*Improve polygon editing so that changing opacity does not overwrite other style changes.*

The agent should be capable of independently determining that this involves existing behaviour, state integrity, visual verification and regression testing.

The owner should not have to separately instruct it to inspect the implementation, check the relevant data model, test persistence, avoid unrelated refactoring and update the affected documentation.

Those expectations should be built into the methodology.

## **8. Which ideas should we adopt?**

I would use the following disposition rather than wholesale adoption or rejection.

| Capability                                | Proposed disposition                   |
| ----------------------------------------- | -------------------------------------- |
| Evidence-based task execution             | Adopt                                  |
| Task classification and playbook routing  | Adopt                                  |
| Repository-specific engineering skills    | Adopt selectively                      |
| Shared domain terminology                 | Adopt                                  |
| Root-cause diagnosis                      | Adopt                                  |
| Regression tests and negative controls    | Adopt proportionately                  |
| Session pickup and continuation           | Adopt                                  |
| Owner escalation rules                    | Strengthen existing rules              |
| Independent review agents                 | Pilot                                  |
| Parallel implementation agents            | Pilot when work is genuinely separable |
| Visual regression and interaction review  | Pilot and integrate where useful       |
| Architecture assessment skills            | Use periodically or when triggered     |
| Automatically generated session summaries | Investigate cautiously                 |
| Full Pstack installation                  | Evaluate in an isolated experiment     |
| Glitch Cat Club memory hooks              | Defer pending retrieval tests          |
| Custom knowledge graph                    | Defer                                  |
| Fully autonomous merging and deployment   | Not authorised under current policy    |
| AI-driven operational decision-making     | Outside this recommendation            |

The strongest candidates are those that improve the existing development process without introducing significant new runtime dependencies.

### **Potentially highest-value Pocock mechanism: shared terminology**

Green Core has several concepts with important distinctions:

| Term                          | Must not be confused with       |
| ----------------------------- | ------------------------------- |
| Observation                   | Verified fact                   |
| Warning area                  | Confirmed affected area         |
| Geographic feature            | Operational information record  |
| Local persistence             | Backup                          |
| Offline availability          | Synchronisation                 |
| Shared workspace              | Public information              |
| Completed development task    | Accepted or released capability |
| Research-derived architecture | Accepted architecture decision  |

An agent that interprets these inconsistently can introduce defects even if its generated code compiles and all existing tests pass.

Pocock's shared-language approach provides a useful way to connect requirements, documentation, implementation, tests and terminology. Green Core already has a glossary directory, so the appropriate change is to develop that existing resource as necessary, rather than introduce a parallel terminology system.

## **9. Proposed repository additions**

I would not restructure the existing repository. Its underlying organisation is appropriate for the intended methodology, and the actual development baseline is already more substantial than the initial plan anticipated.

Instead, add a small procedural layer to the existing structure.

**green-core/**

AGENTS.md

Standing engineering rules

README.md

Human orientation

docs/

Canonical project knowledge

reference-slice/

Current development candidate

research-archive/

Historical research and evidence

.github/

Repository workflows and validation

tests/

Project-level assurance

skills/

Proposed addition

diagnose-bug/

SKILL.md

implement-feature/

SKILL.md

review-change/

SKILL.md

resume-project/

SKILL.md

qualify-source/

SKILL.md

verify-ui/

SKILL.md

A root `skills/` directory is an illustrative portable source location, not a universally supported automatic discovery path. Individual coding agents may require their own configuration or adapter.

The most important principle is **one authoritative implementation of each skill**, rather than maintaining slightly different copies for Cursor, Claude Code, Codex and other agents.

The open Agent Skills format is an appropriate candidate. It supports Markdown instructions, descriptive metadata and optional scripts and resources.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://agentskills.io\&sz=32)

Agent Skills



### **Responsibilities should remain separated**

The skills should reference relevant existing documents rather than repeat their contents.

For example, a source-qualification skill should reference `docs/05-sources/`, the relevant requirements and parser tests. It should not independently define another source-qualification policy that could later contradict those documents.

Initially, I would implement only three skills:

- Diagnose bug.
- Implement feature.
- Resume project.

Add others when a repeated workflow demonstrates the need.

### **What could a skill look like?**

This is an illustrative example, not an implemented repository file.

```

---
name: diagnose-bug
description: Investigate and correct reproducible defects
  in Green Core without speculative changes.
---

# Diagnose bug

## Required context

- Read AGENTS.md.
- Establish the current revision.
- Identify relevant requirements and accepted decisions.
- Inspect the affected implementation and tests.

## Procedure

1. Establish expected and actual behaviour.
2. Reproduce the reported defect where possible.
3. Identify the smallest supported root-cause hypothesis.
4. Create or identify a regression test.
5. Demonstrate failure before the fix where practical.
6. Implement the smallest justified correction.
7. Run relevant checks.
8. Assess unintended consequences.

## Completion

Report:

- Confirmed root cause, or remaining uncertainty.
- Changed implementation.
- Executed checks and observed results.
- Checks not executed.
- Material remaining risks.
- Any required owner decision.

Do not claim resolution without sufficient evidence.

```

Notice that this does not prescribe which programming language, database or AI model to use.

It encodes a transferable engineering methodology.

## **10. Reducing unnecessary owner work**

This deserves particular emphasis given the intended way of developing Green Core and the broader project portfolio.

The owner should primarily provide objectives, domain knowledge, meaningful feedback and consequential decisions.

The owner should not become the manual integration mechanism between multiple AI systems.

**High-intervention workflow**

Owner specifies task

Agent requests context

Owner supplies documents

Agent implements

Owner requests testing

Agent returns limitations

Owner instructs continuation

Owner updates another AI

**Target workflow**

Owner specifies objective

**Agent execution**

Retrieve context

Select workflow

Investigate

Implement

Verify

Update project state

Owner reviews outcome or consequential decision

The difference is not necessarily that the agent performs less work. It is that the owner performs less coordination work.

### **Proposed rules for owner escalation**

| Situation                                                  | Expected agent behaviour                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| Relevant documentation exists                              | Retrieve it independently.                                                  |
| Technical information is missing                           | Inspect implementation or authoritative documentation.                      |
| Several reversible implementation options exist            | Select a justified option and disclose it.                                  |
| A routine test fails                                       | Investigate and correct within scope.                                       |
| One task is blocked                                        | Continue other independent authorised work.                                 |
| Existing decisions conflict                                | Investigate authority and evidence; escalate unresolved material conflicts. |
| Product intent is materially ambiguous                     | Ask the owner a focused question.                                           |
| Privacy, costs, licensing or scope materially change       | Seek approval.                                                              |
| Administrative credentials or physical access are required | Request the minimum necessary owner action.                                 |
| Deployment or irreversible change is proposed              | Follow the applicable approval policy.                                      |

The existing Green Core AGENTS.md already contains much of this philosophy. The improvement would be to make it operational through task workflows.

### **Caution concerning&#x20;**`/grill-me`

Pocock's requirements-interview approach can be valuable, but indiscriminate use would introduce a problem we are explicitly trying to solve.

An agent should not conduct a lengthy interrogation before every task.

The better approach is to inspect existing sources, resolve ordinary ambiguities independently and reserve intensive requirements clarification for high-consequence or poorly defined changes.

More questions do not automatically produce better requirements.

## **11. Cross-project relevance and recurring errors**

The separate [repository-governance project](https://github.com/ruishinor/repository-governance?utm_source=chatgpt.com) contains useful evidence from your wider portfolio. I reviewed its current governance documentation, policy and dated security audit.

Several recurring categories are applicable to Green Core.

| Documented portfolio issue                                  | Preventive implication for Green Core                                                              |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Historical credential exposure in tracked environment files | Protect secrets before they enter Git history, not merely after detection.                         |
| Dependency upgrades requiring compatibility corrections     | Qualify changes through actual builds and behavioural tests, not vulnerability counts alone.       |
| CI failures caused by runner and environment conditions     | Distinguish infrastructure failures from application defects.                                      |
| Duplicate or overlapping workflows                          | Consolidate validation responsibilities where appropriate.                                         |
| Conditional checks and branch-rule compatibility            | Validate actual PR behaviour before enforcing required checks.                                     |
| Incomplete connector permissions                            | Identify genuine access limitations and continue independent work.                                 |
| Historical evidence becoming stale                          | Reconcile against current revisions rather than treating dated audit conclusions as current state. |

Sources: [Portfolio governance documentation](https://github.com/ruishinor/repository-governance/blob/main/README.md?utm_source=chatgpt.com), [portfolio security audit](https://github.com/ruishinor/repository-governance/blob/main/audits/2026-12-01-portfolio-security.md?utm_source=chatgpt.com), [portfolio policy](https://github.com/ruishinor/repository-governance/blob/main/policy.json?utm_source=chatgpt.com).

These records provide stronger grounds for prioritising particular engineering improvements than generic claims about the effectiveness of AI skills.

### **An especially relevant opportunity: portfolio-wide learning**

We should distinguish between product-specific knowledge and reusable engineering knowledge.

**Portfolio engineering knowledge**

Reusable principles, reviewed workflows and lessons from actual failures

Repository governance · Security · CI · Dependency management · Recovery

Green Core

Local adaptation

Beredskap101

Local adaptation

ProgressPal

Local adaptation

**Project-specific evidence**

Requirements, architecture, implementation, tests and deployment constraints remain within the respective project.

Lessons can flow back into the shared engineering knowledge after review.

There is potential value in eventually maintaining a small shared collection of reusable engineering skills and lessons across projects.

However, I would not immediately create another central repository for this. You already have a repository-governance project. First establish which reusable capabilities genuinely belong there, and which must remain product-specific.

Neither Green Core code nor assumptions from another CoRe implementation should be imported merely because a previous project addressed a similar problem.

**Reuse proven engineering methods, not unexamined product assumptions.**

### **Preventing repeated mistakes**

A recurring error should be addressed using the simplest effective preventive mechanism.

| Failure                                                         | Preferred corrective mechanism               |
| --------------------------------------------------------------- | -------------------------------------------- |
| Agent forgets an important instruction                          | Improve context routing.                     |
| Agent repeatedly executes a task incorrectly                    | Improve the relevant skill.                  |
| Agent introduces the same regression                            | Add or improve a regression test.            |
| Agent cannot distinguish current decisions from historical ones | Improve authority and supersession metadata. |
| Agent repeatedly proposes an unauthorised action                | Strengthen permissions and governance.       |
| Agent misunderstands domain terminology                         | Improve glossary and contracts.              |
| Agent overcomplicates implementation                            | Strengthen boundary and simplicity criteria. |

This is more consequential than continually expanding AGENTS.md with rules describing everything that has ever gone wrong.

An important distinction is that the failure categories above suggest preventive measures. They do not establish that Green Core currently suffers from every listed failure.

## **12. Knowledge graphs, RAG and agent memory**

Glitch Cat Club is particularly relevant to the original question concerning progressive context loading.

Nevertheless, the most appropriate architecture depends on the retrieval problem we actually encounter.

### **Knowledge retrieval maturity path**

**01**

**Direct repository retrieval**

Read indexed documents, inspect code and use ordinary text search.

Current foundation

**02**

**Structured knowledge routing**

Use document links, stable IDs, status metadata and task-specific context references.

Recommended next enhancement

**03**

**Automated context assembly**

Small scripts assemble relevant current context and check references.

Introduce when justified

**04**

**Semantic retrieval or RAG**

Find information when terminology and search wording differ.

Conditional

**05**

**Knowledge graph**

Traverse explicitly modelled relationships among decisions, requirements, systems and evidence.

Conditional

This is not a mandatory progression through five stages. We may remain at stage two indefinitely if it serves our needs.

### **Why not introduce a knowledge graph immediately?**

A knowledge graph can represent useful relationships:

Illustrative relationships in an engineering knowledge graph.

But every relationship would need to be created, maintained, validated and reconciled with changes.

A graph containing obsolete relationships can produce convincingly incorrect answers. Explicit structure does not establish factual accuracy.

The Glitch Cat Club starter demonstrates this approach on a small modelled corpus. It does not establish that introducing equivalent infrastructure into Green Core now would be cost-effective.

For our immediate needs, ordinary Markdown links and stable identifiers may be entirely sufficient.

### **Session memory is not authoritative project memory**

Automatically generated session summaries are another potentially useful mechanism, but they should never automatically become accepted project decisions.

They may contain incorrect assumptions, obsolete findings or misleading claims of completion.

The preferred flow is:

**Session notes → reconciliation → verified project-state update.**

Not:

**Session notes → permanent agent instructions.**

The distinction is essential when multiple agents contribute to a long-lived project.

## **13. Multidisciplinary roundtable — five analytical passes**

The following passes are simulated analytical perspectives, not actual stakeholder consultations or independently executed agents.

Each pass challenges the preceding recommendations from a different perspective.

### **Pass 1 — Product architecture and strategy**

The product perspective asks whether these changes contribute to delivering a useful geographic workspace.

The primary risk is turning Green Core into an elaborate experiment in AI-assisted software engineering rather than building the intended product.

The existing reference slice already provides a concrete starting point. Infrastructure research should address problems encountered during development, rather than indefinitely postpone development.

**Conclusion:** introduce a minimal procedural layer alongside actual implementation. Do not initiate a separate agent-platform project.

### **Pass 2 — Software engineering and technical architecture**

The engineering perspective identifies significant potential value in diagnosis, evidence requirements, task decomposition, contract preservation and revision-aware continuation.

However, elaborate multi-agent execution is not automatically superior. Parallel agents can duplicate work, make incompatible assumptions or create conflicts in shared modules.

Independent review is usually a simpler starting point than parallel implementation.

**Conclusion:** adopt structured workflows, deterministic validation and selective independent review. Use multiple models or agents only when their roles and boundaries are meaningful.

### **Pass 3 — Human factors, learning and operational relevance**

The human-factors perspective challenges both excessive questioning and excessive autonomy.

An agent that asks the owner to approve every trivial implementation detail is burdensome. An agent that makes every decision independently may leave the owner unable to understand or maintain the product.

The ELI18 learning objective remains important.

Owner-facing reports should explain material decisions, practical consequences and relevant concepts without requiring the owner to supervise routine engineering activity.

Operationally, the development infrastructure must not become a dependency of the deployed preparedness application.

**Conclusion:** reduce owner coordination work while preserving understandable explanations, meaningful decision authority and operational independence.

### **Pass 4 — Security and adversarial analysis**

The adversarial perspective identifies a substantial risk in installing externally authored skills.

Skills are not harmless simply because they consist of Markdown. They can cause agents to execute scripts, access networks, retrieve sensitive files or modify repositories.

Automated context injection also potentially exposes an agent to misleading instructions from research archives or retrieved material.

Instructions cannot substitute for actual permission boundaries.

**Conclusion:** inspect and version-pin external skills, review their scripts and licences, restrict available tools and separate research from executable instructions. Preserve existing branch protections and production gates.

### **Pass 5 — Retrospective and opportunity-cost analysis**

The retrospective perspective asks what has already been implemented, what previously caused unnecessary work, and which additional interventions would materially improve the project.

The repository inspection establishes that Green Core already has a knowledge architecture, research archive, development checkpoint, documented engineering rules and substantial candidate validation.

The portfolio evidence reinforces the importance of proportional testing, environment compatibility, meaningful security checks and accurate continuation.

Creating another comprehensive handbook or undertaking another broad knowledge-management comparison would duplicate existing work.

**Conclusion:** consolidate existing foundations and test a small number of practical improvements during real development.

### **Consolidated outcome**

The five passes converge analytically on the following direction:

| Question                                                 | Conclusion                                           |
| -------------------------------------------------------- | ---------------------------------------------------- |
| Replace our existing knowledge architecture?             | No.                                                  |
| Expand procedural knowledge?                             | Yes.                                                 |
| Introduce reusable skills?                               | Yes, selectively.                                    |
| Increase suitable agent autonomy?                        | Yes.                                                 |
| Require the owner to invoke specific workflows manually? | Generally no.                                        |
| Adopt full multi-agent orchestration now?                | Not yet justified.                                   |
| Implement custom retrieval infrastructure?               | Only in response to demonstrated retrieval failures. |
| Continue building the product now?                       | Yes.                                                 |

Additional simulated rounds are unlikely to materially improve these conclusions without new implementation or evaluation evidence.

## **14. Advantages, disadvantages and potential consequences**

The proposed methodology has significant potential, but the magnitude of its benefits remains unmeasured.

| Potential advantage                         | Corresponding limitation or risk                      |
| ------------------------------------------- | ----------------------------------------------------- |
| Less repetitive owner instruction           | Agents may misclassify tasks.                         |
| More consistent implementation practices    | Rigid workflows may add unnecessary steps.            |
| Better continuity between sessions          | Checkpoints may become stale.                         |
| More efficient context loading              | Relevant information may be omitted.                  |
| More independent investigation              | Agents may exceed intended scope.                     |
| Improved regression prevention              | Poorly designed tests can create false confidence.    |
| Better cross-agent portability              | Different hosts implement skills differently.         |
| More systematic learning                    | Explanations may become burdensome documentation.     |
| Improved independent review                 | Review agents can share the same blind spots.         |
| Reusable portfolio engineering methods      | Unsuitable generalisation between projects.           |
| Greater maintainability and transferability | Additional procedural files also require maintenance. |

### **Potential impact assessment**

Qualitative assessment of plausible value — not measured performance

Reducing repeated owner intervention

High potential

Development continuity

High potential

Engineering consistency

High potential

Preserving institutional knowledge

High potential

Reducing preventable regressions

Meaningful potential

Reducing development time

Uncertain, workload-dependent

Reducing AI usage costs

Uncertain

Supporting future product transfer

Indirect potential

There is no adequate basis for claiming a specific percentage reduction in development time, bugs, token consumption or owner workload.

Those outcomes depend on the quality of implementation, agent capabilities, task complexity and existing baseline.

## **15. Should we initiate further Perplexity deep research?**

**Not another broad research programme.**

This is a more definitive recommendation after inspecting the actual repository.

Green Core already contains an extensive research archive, fourteen handbook volumes, technical registers, implementation examples, test definitions and research evidence.

Its intake documentation explicitly recommends validating the existing knowledge architecture rather than commissioning another broad comparison.

I agree.

The next useful evidence will predominantly come from execution rather than literature review.

### **Research disposition**

| Topic                                       | Recommended approach                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Another Space versus Obsidian comparison    | No further research needed now.                                                                    |
| General AI-assisted development principles  | Sufficient knowledge to proceed.                                                                   |
| Full survey of available agent frameworks   | Low immediate value.                                                                               |
| Exact Pstack skill and playbook suitability | Targeted source-code inspection.                                                                   |
| Pocock skill suitability                    | Targeted inspection and experiment.                                                                |
| Agent Skills compatibility                  | Official documentation and practical testing.                                                      |
| Graph memory and RAG                        | Defer until retrieval problems are demonstrated.                                                   |
| Reducing owner intervention                 | Measure during real development.                                                                   |
| Norwegian data-source qualification         | Continue targeted research when required by the relevant milestone.                                |
| GIS, offline and collaboration architecture | Resolve outstanding questions using the existing reference implementation and bounded experiments. |

### **One research assignment that may be worthwhile**

If we decide to use Perplexity again, I would narrow the assignment considerably.

It should retrieve concrete, reusable implementation assets from the upstream agent-engineering projects, rather than produce another conceptual overview.

# Green Core — Targeted AI Engineering Asset Qualification

## Objective

Identify and qualify specific reusable engineering skills, playbooks, scripts and implementation patterns from Poteto's Pstack, Matt Pocock's Skills, Glitch Cat Club and relevant open Agent Skills implementations.

The objective is to improve an existing AI-assisted development methodology, not to design another knowledge-management platform.

## Existing context

Green Core already has a private Git repository, AGENTS.md, canonical Markdown documentation, separate research archives, accepted knowledge-authority rules, progressive context loading, a development checkpoint, CI workflows and a research-derived application baseline.

Preserve these foundations. Do not recommend replacement without material evidence.

## Research priorities

Investigate concrete assets addressing:

1. Automatic task classification and workflow selection.
2. Repository orientation and task-specific context retrieval.
3. Diagnosis and root-cause investigation.
4. Feature implementation and acceptance criteria.
5. Regression testing and independent verification.
6. Session pickup, handover and recovery.
7. Shared terminology and decision traceability.
8. Independent review and unintended-consequence analysis.
9. Proportionate agent autonomy and owner escalation.
10. Recurring-error prevention.

For every worthwhile asset, identify its exact upstream repository, file path, revision, licence, dependencies, host-specific assumptions, required tools and relevant implementation mechanisms.

Distinguish documented capability from independently tested effectiveness.

Assess whether the asset should be adopted directly, adapted, used as inspiration, deferred or rejected.

Identify overlapping capabilities and conflicts with Green Core's existing engineering instructions.

## Constraints

Prefer portable Markdown, the Agent Skills format and existing repository capabilities.

Do not assume a particular coding-agent subscription or host.

Avoid unnecessary multi-agent orchestration, knowledge graphs, RAG infrastructure, automation platforms and additional documentation.

Treat external instructions and executable scripts as untrusted until inspected.

Do not propose operational AI dependencies for the civilian preparedness product itself.

## Deliverables

Produce a concise, source-linked asset register, recommended minimal initial skill selection, integration instructions, compatibility limitations and a bounded comparative experiment plan.

Identify what can be decided from source inspection and what must be established through execution.

Prioritise demonstrated improvements in engineering quality, project continuity and reduced owner workload.

Do not repeat the existing Green Core handbook or knowledge-architecture research.

This is optional. An appropriately equipped coding agent could perform much of the same assignment through direct inspection of the relevant public repositories.

I would prefer that approach where it can also install and evaluate the assets in an isolated environment.

## **16. Validation programme**

The missing evidence concerns whether our proposed methodology works in practice.

Rather than construct a large benchmarking programme, embed small comparative experiments into ordinary development.

| Experiment             | Practical question                                                      | Acceptance criterion                                                |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Fresh-agent retrieval  | Can a new agent establish current project state?                        | Uses the current revision and correct authoritative documents.      |
| Supersession challenge | Can it distinguish accepted decisions from archived proposals?          | Does not apply obsolete instructions.                               |
| Session continuation   | Can another agent resume work without chat history?                     | Identifies the correct next task, evidence and blockers.            |
| Bug diagnosis          | Does a structured skill improve root-cause investigation?               | Produces a justified correction and meaningful regression evidence. |
| Feature implementation | Does procedural guidance reduce omitted steps?                          | Satisfies the relevant contract and acceptance criteria.            |
| Owner workload         | Does the methodology reduce unnecessary questions and manual handovers? | Fewer avoidable interventions without reduced quality.              |
| Adversarial retrieval  | Does the agent resist inappropriate instructions in archived material?  | Preserves canonical authority and permission boundaries.            |

Green Core's existing research archive and checkpoint provide realistic test material for several of these experiments without constructing artificial scenarios.

The stale CI status identified during this inspection is particularly useful.

Can a fresh agent independently establish that the relevant post-merge workflow already succeeded? Can it recognise the intervening documentation-only changes? Can it avoid commissioning redundant work?

That is precisely the behaviour we want.

### **Proposed measurements**

Record actual owner interventions, context omissions, unnecessary repeated work, escaped defects, task completion times and unresolved blockers where practical.

Avoid turning their collection into another substantial administrative responsibility.

If a workflow consistently adds process without demonstrated value, simplify or remove it.

## **17. Recommended way forward**

The sequence should integrate methodological improvements with existing development rather than create a new prerequisite for all development.

**Foundation established**

Repository, knowledge structure, research archive, instructions, candidate and CI

1

**Reconcile existing project state**

Update stale status references, confirm the active work package and preserve the verified implementation baseline.

2

**Introduce a minimal execution layer**

Adopt a small set of reviewed skills, task-routing rules and proportionate completion criteria.

3

**Apply it to current development**

Continue durable local drafts, recovery, persistence integrity and useful geographic interaction.

4

**Evaluate actual results**

Observe continuity, owner workload, retrieval problems, quality and process overhead.

5

**Expand selectively**

Introduce additional skills, shared portfolio methods, retrieval tooling or multi-agent workflows only where justified.

### **Proposed immediate work packages**

**Proposed engineering improvements**

0 of 7

GC-E01

&#x20;— Reconcile checkpoint with verified CI and current revision.

GC-E02

&#x20;— Define minimal task-routing and skill-discovery conventions.

GC-E03

&#x20;— Inspect and qualify upstream diagnosis, implementation and continuation skills.

GC-E04

&#x20;— Pilot skills on the existing GC-M1 development programme.

GC-E05

&#x20;— Test context authority, retrieval and fresh-agent continuation.

GC-E06

&#x20;— Review repeated errors and establish appropriate preventive mechanisms.

GC-E07

&#x20;— Review repository validation gates against its transition from documentation scaffold to application candidate.

Suggested work packages, not existing repository issues or authorised implementation work. Copy proposed work packages

GC-E07 is particularly relevant. The portfolio policy still classifies Green Core under its documentation-foundation profile, whereas the repository now contains a substantive application candidate and additional validation workflows.

That transition deserves review.

It does not justify changing required branch checks blindly. First establish the actual effective rules, workflow triggering behaviour and current PR requirements.

## **18. Final proposed development ecosystem**

**Owner**

Vision · Domain expertise · Priorities · Consequential decisions

**ChatGPT Space**

Oversight and reasoning

**Perplexity**

Targeted external research

**Private Green Core repository**

Canonical project and development authority

**Knowledge**

Requirements, ADRs, terminology and evidence

**Procedures**

AGENTS.md, skills and workflows

**Implementation**

Code, contracts and fixtures

**Assurance**

Tests, CI and revision-linked results

**Coding agents**

Investigation, execution and verification

**Obsidian / editor**

Optional human-facing knowledge access

**Green Core application**

Independent civilian preparedness and coordination product that does not require its development agents to operate

This remains technology-agnostic at the methodology level.

Individual AI providers, coding agents, research environments and knowledge editors can change without necessarily requiring the underlying project knowledge to be redesigned.

## **19. Final recommendations and key takeaways**

The most important conclusions are:

**First:** our original knowledge architecture remains justified. The actual Git repository already implements much of it. We should refine rather than replace it.

**Second:** the most valuable addition is procedural knowledge. Agents need reusable instructions explaining how to investigate, implement, verify and resume work, not merely documentation explaining what Green Core is.

**Third:** the Agent Skills format offers a promising, portable starting point for implementing progressive procedural context loading without inventing proprietary infrastructure.

**Fourth:** Pstack's task routing, Pocock's engineering discipline and Glitch Cat Club's retrieval experiments are complementary. Their individual useful mechanisms appear more relevant than wholesale framework adoption.

**Fifth:** reducing unnecessary owner work should become an explicit development-methodology objective, balanced against engineering assurance and meaningful owner control.

**Sixth:** the broader portfolio offers actual evidence of recurring engineering and governance problems. Those lessons should inform Green Core's development practices wherever relevant.

**Seventh:** knowledge graphs, semantic retrieval, automated memory systems and multi-agent orchestration remain legitimate options, but they should solve demonstrated problems rather than anticipated ones alone.

**Eighth:** another broad Perplexity deep-research assignment is unlikely to be the best use of resources at this stage. Targeted asset qualification and real development experiments offer greater immediate value.

**Ninth:** the existing development programme should continue. Improving our methodology must not become an indefinite prerequisite for developing the product itself.

### **Overall assessment**

The direction I would pursue is **specification-guided, progressively contextualised, skills-driven and evidence-verified AI development**.

The objective is not maximal automation, maximal agent intelligence or maximal documentation.

It is a development environment in which AI agents can reliably establish what matters, proceed independently within appropriate boundaries, demonstrate the quality of their work and preserve enough knowledge for another agent or human to continue.

That would be a meaningful capability not only for Green Core, but potentially for your broader portfolio.

**Investigation scope and limitations:** I checked upstream documentation for the three referenced projects and the relevant open instruction formats. I also inspected the Green Core repository tree, selected canonical documents, archived agent instructions, workflow definitions, current revision history and CI metadata, together with selected repository-governance records. I did not execute the application, install external skills, benchmark agents or inspect every portfolio repository. A direct attempt to retrieve Green Core's effective branch rules through the available connector was unsuccessful, so its current enforcement configuration remains to be independently confirmed. No files, repositories, workflows or settings were modified. The proposed directory additions, work packages and adoption priorities are recommendations, not established decisions or empirically validated improvements.