<img width="251" height="252" alt="image" src="https://github.com/user-attachments/assets/2e17df08-db38-435e-b824-a669fc3c6b43" />

# Green Core

Independent civilian preparedness, situational awareness, community resilience and geographic coordination. A greenfield project for Community Response (CoRe) Awareness.

**Status:** pre-development; no application, operational capability or deployed service has been validated.

This is a separate greenfield product, initially for a private, closed, non-commercial community. It does not assume the code, architecture or operational authority of existing CoRe implementations. Preserve future transferability without making acquisition the product's purpose.

Start with [the project index](docs/index.md), [product scope](docs/01-product/scope.md) and [engineering instructions](AGENTS.md).

## Repository map

- `docs/` — canonical Markdown knowledge, optionally opened as an Obsidian vault.
- `src/`, `schemas/`, `fixtures/`, `tests/`, `prototypes/` — application, contracts, synthetic data, executable tests and experiments.
- `.github/` — workflows and dependency update configuration.

ChatGPT Space is an oversight and reasoning environment; Perplexity is a research environment. Accepted decisions and engineering contracts belong in this repository. GitHub issues track active implementation.

## Validation

Run `python tests/check_docs.py` with Python 3 (or `python3 tests/check_docs.py`). This is a documentation baseline check, not an application or security test.

No public release or deployment is authorised by this scaffold.
