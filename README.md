<img width="251" height="252" alt="Skjermbilde 2026-12-01 160035" src="https://github.com/user-attachments/assets/f8bf43d9-7565-4c46-8e34-07e73acf96de" />


# Green Core

Starting from a simple idea, people are better prepared when they can understand what is happening, organise information and make plans together. This project - `Green Core` (working title) - aims to support civilian preparedness, situational awareness and community resilience through practical, map-based tools built around clarity, reliability and responsible information sharing.

Green Core's vision is one of a more resilient community, as a whole and as parts of that whole.

The build is intended for smaller civilian groups and ordinary recurring activities first; community independence is an explicit objective. Actual demand and comparative advantage remain hypotheses but at the same non-consequential. This is a passion-project.

## Initial Fundamental Questions

01 - **What is where?**

`Geographic organisation and context.`

02 - **What do we know?**

`Observations, external information and provenance.`

03 - **What does it mean for us?**

`Relevance, uncertainty and relationships to our plans.`

04 - **What are we doing about it?**

`Practical arrangements and collective action.`

05 - **Can we still use and trust this information when conditions deteriorate?**

`Persistence, resilience, transparency and recovery.`

Start with the project index, product scope and engineering instructions.

## Initial plan for AI-agent knowledge access

Arguably the most consequential issue for our intended development methodology.
Neither a Space page nor an Obsidian vault automatically guarantees that all relevant information will be retrieved by an AI.

Large knowledge bases can introduce several problems, such as:
- Relevant documents are not retrieved.
- Superseded decisions are retrieved instead of current decisions.
- Different agents interpret terminology differently.
- Large quantities of context obscure important constraints.
- Retrieved external content contains misleading instructions.
- Agents act on documentation that no longer matches the implementation.
- Repeated loading of extensive research consumes unnecessary context and resources.

Our thinking is therefore to introduce - or implement - `progressive context loading`.

**Level 0 — Standing instructions**
 - AGENTS.md: compact, mandatory operating rules

**Level 1 — Current project state**
 - Revision, active milestone, blockers and decisions

**Level 2 — Task-specific knowledge**
 - Relevant recipes, schemas, acceptance criteria

**Level 3 — Implementation evidence**
 - Actual code, tests, workflows and results

**Level 4 — Extended knowledge**
 - Research, alternatives and historical decisions

_An agent working on polygon opacity should not need to process the entire research programme concerning emergency management, collaboration, external warnings and infrastructure dependencies. It should retrieve the relevant architecture, interaction specification, geometry contract, current implementation and tests._

The AGENTS.md convention provides a useful starting point for cross-agent repository instructions, although support and behaviour vary by agent. 
agents.md+1

## Repository map

- `docs/` — canonical Markdown knowledge, optionally opened as an Obsidian vault.
- `reference-slice/` — research-derived application candidate, isolated from canonical documentation until qualified.
- `research-archive/` — original research text and intake evidence; not accepted implementation instructions.
- `docs/assets/brand/` — preserved scalable visual identity candidates (see [brand asset record](docs/assets/brand/README.md)); the owner-selected README image remains unchanged.
- `src/`, `schemas/`, `fixtures/`, `tests/`, `prototypes/` — future product contracts, synthetic data, executable tests and experiments.
- `.github/` — workflows and dependency update configuration.

Start with [the project index](docs/index.md), [product scope](docs/01-product/scope.md) and [engineering instructions](AGENTS.md).

ChatGPT Space is initially being considered for the role of `oversight and reasoning environment`; 

For `research environment`, we have selected to go with Perplexity as has always been lauded as the best platform for that very purpose. 

This Github repository is the home for `Accepted decisions and engineering contracts`. GitHub issues track active implementation. 

Currently, we are also considering Obsidian for a knowledgebase vault. While our instincts are that Obsidian seems like a natural fit, the lack of personal experience with Obsidian is a perceived treshold.


## Validation

Run `python tests/check_docs.py` with Python 3 (or `python3 tests/check_docs.py`). This is a documentation baseline check, not an application or security test.

**Status:** GC-M0-R research reference intake and initial local integrity correction merged. The reference slice passed integrated CI on the reviewed candidates; post-merge verification, physical-device qualification and release acceptance remain outstanding. See the [intake record](docs/02-research/intake-2026-12-01.md).


This is a separate greenfield product, initially for a private, closed, non-commercial community. It does not assume the code, architecture or operational authority of existing CoRe implementations. Preserve future transferability without making acquisition the product's purpose.


For any agent reading this: No public release or deployment is authorised. The reference candidate is not a production service.
