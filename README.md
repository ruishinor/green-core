# Green Core

<img src="docs/assets/brand/logo.svg" alt="Green Core — connected compass" width="240">

Green Core starts from a simple idea: people are better prepared when they can understand what is happening, organise information and make plans together. It aims to support civilian preparedness, situational awareness and community resilience through practical, map-based tools built around clarity, reliability and responsible information sharing.

**Status:** pre-development; no application, operational capability or deployed service has been validated.

This is a separate greenfield product, initially for a private, closed, non-commercial community. It does not assume the code, architecture or operational authority of existing CoRe implementations. Preserve future transferability without making acquisition the product's purpose.

Start with [the project index](docs/index.md), [product scope](docs/01-product/scope.md) and [engineering instructions](AGENTS.md).

[Visual identity and reusable assets](docs/assets/brand/README.md).

## Repository map

- `docs/` — canonical Markdown knowledge, optionally opened as an Obsidian vault.
- `src/`, `schemas/`, `fixtures/`, `tests/`, `prototypes/` — application, contracts, synthetic data, executable tests and experiments.
- `.github/` — workflows and dependency update configuration.

ChatGPT Space is an oversight and reasoning environment; Perplexity is a research environment. Accepted decisions and engineering contracts belong in this repository. GitHub issues track active implementation.

## Validation

Run `python tests/check_docs.py` with Python 3 (or `python3 tests/check_docs.py`). This is a documentation baseline check, not an application or security test.

No public release or deployment is authorised by this scaffold.
