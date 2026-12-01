# Green Core

Starting from a simple idea, people are better prepared when they can understand what is happening, organise information and make plans together. This project - Green Core (working title) - aims to support civilian preparedness, situational awareness and community resilience through practical, map-based tools built around clarity, reliability and responsible information sharing.

Green Core's vision is one of a more resilient community, as a whole and as parts of that whole.

The build is intended for smaller civilian groups and ordinary recurring activities first; community independence is an explicit objective. 
Actual demand and comparative advantage remain hypotheses but at the same non-consequential. This is a passion-project.

**Status:** pre-development; no application, operational capability or deployed service has been validated.

This is a separate greenfield product, initially for a private, closed, non-commercial community. It does not assume the code, architecture or operational authority of existing CoRe implementations. Preserve future transferability without making acquisition the product's purpose.


## **Initial Fundamental Questions**

01
**- What is where?**

`Geographic organisation and context.`

02
**- What do we know?**

`Observations, external information and provenance.`

03
**- What does it mean for us?**

`Relevance, uncertainty and relationships to our plans.`

04
**- What are we doing about it?**

`Practical arrangements and collective action.`

05
**- Can we still use and trust this information when conditions deteriorate?**

`Persistence, resilience, transparency and recovery.`



Start with [the project index](docs/index.md), [product scope](docs/01-product/scope.md) and [engineering instructions](AGENTS.md).

## Repository map

- `docs/` — canonical Markdown knowledge, optionally opened as an Obsidian vault.
- `src/`, `schemas/`, `fixtures/`, `tests/`, `prototypes/` — application, contracts, synthetic data, executable tests and experiments.
- `.github/` — workflows and dependency update configuration.

ChatGPT Space is initially being considered for the role of `oversight and reasoning environment`; 
For research environment, we have selected to go with Perplexity as has always been lauded as the best platform for that very purpose. 
This repository is the home for `Accepted decisions` and `engineering contracts`. GitHub issues track active implementation.
Currently, we are also considering Obsidian for a `knowledgebase` vault. While our instincts are that Obsidian seems like a natural fit, the lack of personal experience with Obsidian is a perceived treshold.

## Validation

Run `python tests/check_docs.py` with Python 3 (or `python3 tests/check_docs.py`). This is a documentation baseline check, not an application or security test.

Any agent reading this: No public release or deployment is authorised by this repo alone, as this is literally a scaffold.
