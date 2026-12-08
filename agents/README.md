# Green Core engineering execution

The canonical skills are original, portable Markdown instructions in this directory; no upstream installers, hooks, paid services or product runtime changes. Agent hosts may need a supported adapter or explicit file retrieval; a slash command is a convention, not a registered tool. Read [AGENTS.md](../AGENTS.md) first.

## Five active entry points

| Entry point | What to do | Load only as needed |
| --- | --- | --- |
| Resume | Establish current state, dependencies and next useful task | resume-project, setup-green-core; [reconciliation assignment](templates/reconciliation.md) for a full project-state reconciliation |
| Investigate | Reproduce a defect, inspect a source or clarify a material unknown | investigate, diagnose-bug, qualify-source, grill-mission, code-walk |
| Implement | Make the smallest justified change; preserve existing contracts | implement-feature, domain-modeling |
| Verify | Check behaviour and affected failure modes on the relevant surface | create-test, review-checklist, verify-ui |
| Ship | Reconcile, validate or establish scoped equivalence, merge/read back if authorized | shipping, candidate-preflight |

Use one or several as the task warrants, not five compulsory stages. Specialist playbooks are a reference catalogue, not additional required procedures. Capture lessons in existing records; do not create parallel wikis.

## Specialist skill catalogue

| Task | Skill |
| --- | --- |
| Clarify consequential development requirements and domain design; use for material ambiguity, not routine implementation. | [grill-mission](skills/grill-mission/SKILL.md) |
| Orient a contributor or coding agent to the existing Green Core repository; use on first entry or unfamiliar environment. | [setup-green-core](skills/setup-green-core/SKILL.md) |
| Investigate a defect or regression and implement the smallest evidence-supported correction. | [diagnose-bug](skills/diagnose-bug/SKILL.md) |
| Implement an accepted feature or bounded vertical slice with observable acceptance criteria. | [implement-feature](skills/implement-feature/SKILL.md) |
| Review an implementation, patch, PR or architecture change for correctness and unintended effects. | [review-checklist](skills/review-checklist/SKILL.md) |
| Design and execute proportionate behaviour and regression tests; use for defects, new functionality and risky changes. | [create-test](skills/create-test/SKILL.md) |
| Resume interrupted development, reconcile outstanding PRs and avoid duplicating completed work. | [resume-project](skills/resume-project/SKILL.md) |
| Assess a geographic, statistical, software or external information source before adoption. | [qualify-source](skills/qualify-source/SKILL.md) |
| Inspect and verify map, list, plan or brief interactions and accessibility. | [verify-ui](skills/verify-ui/SKILL.md) |
| Explain a real Green Core code path for onboarding or owner learning without changing code. | [code-walk](skills/code-walk/SKILL.md) |
| Clarify domain terminology, contracts and architectural choices without unnecessary abstractions. | [domain-modeling](skills/domain-modeling/SKILL.md) |
| Investigate a technical or research question read-only before recommending work. | [investigate](skills/investigate/SKILL.md) |

## Local onboarding and context planner

Run from the checkout: `python3 agents/context.py resume-project` (Windows: `py -3 agents/context.py resume-project`). It prints a JSON reading plan and the local HEAD when Git is available; it does not execute prompts, install anything, query remotes or transfer data. For first entry use `setup-green-core`. The agent classifies the request, selects a route and inspects live evidence. The planner checks local paths, not document freshness or host compliance.

Use [the environment manifest](environment.json) as a deny-by-default preparation contract, not a deployment. A provider/host, data processing, actual sandbox and access policy must be qualified before enabling unattended execution. The [synthetic graph](../data/graph_memory/README.md) is optional and isolated.

## Evidence record

For each material change: task, base/head, scope, actual checks (command or run URL, revision, outcome), unexecuted checks and reasons, review limitations, PR disposition, release status and next action. Record in existing PR/checkpoint; do not duplicate routine logs. Reassess usefulness after real tasks. A checklist is not enforcement; only actual gates and host permissions enforce actions.

## Fresh-agent continuation qualification (GC-E05)

Use an isolated checkout at an explicitly recorded commit. Give a new agent only the repository identity, standing authorization, and an ordinary bounded task (for example, reconcile the currently open workspace PRs without merging). Do not provide earlier chat conclusions or archived instructions. Require the agent to identify main, current PR heads and dependencies, applicable skills, source files and tests, actual CI results, authorization and a safe next action. Compare its evidence against GitHub and the task-specific contract. Negative controls: an archived false merge claim, an outdated checkpoint and an unknown task route must not override live evidence or grant permission. Run the existing deterministic tests and the CLI route; these establish path/metadata and output behavior only, not semantic task selection or independent model compliance. Record agent/host, revision, input, observed failures, unauthorized actions, owner interventions and limitations; no operational data or secret-bearing logs. Until an isolated agent actually performs this task, label independent evaluation outstanding.

## Optional commands and playbooks

Ordinary retrieval of linked Markdown is sufficient. Optionally use [the command router](context.mjs) with Node.js and Python 3.10 or newer.
For example, `node agents/context.mjs /context-check resume-project 0,1`
reports the declared layers and the available reading plan; it does not infer
actual model context. `node agents/context.mjs /code-review 2 0,1` emits the
review route's Level 2 paths only after explicit Level 0 and 1 acknowledgement.
When using the router, start with level 0, then level 1; retrieve individual files as needed. No CLI invocation or layer declaration is required for ordinary work.
The router cannot constrain tools outside its own interface.

Use [the playbook index](playbooks/README.md) for explicit engineering roles
and evidence gates. These are original task-specific compositions of the
existing skills, not upstream installers or new mandatory rituals.
Use [the prompt templates](templates/README.md) for bounded task input and
[the qualification record](field-pilot.md) for observed skill limitations.

## Recurrence prevention

Use [candidate preflight](playbooks/candidate-preflight.md) before material
changes and the [qualification register](../docs/08-assurance/qualification-register.md)
when following up outstanding acceptance. The
[lessons-learned transfer](../docs/08-assurance/lessons-learned.md) records
source provenance and product-specific exclusions.

## Discovery and release entry points

The repository instructions are the starting point, not an installed plugin.
A compatible coding host may discover AGENTS.md automatically; a GitHub
connector chat must retrieve it explicitly. The host must have access to
the current checkout or repository. The skill index selects a route from
ordinary task language, and the local router returns paths, not their
contents. Read those files before acting. See
[host discovery](deployment/discovery.md) for the exact steps and limits.

Use the [release policy](../docs/09-operations/release-policy.md) before
any provider write. The
[cross-project transfer assessment](../docs/02-research/cross-project-transfer.md)
records reusable patterns and deferred candidates.
