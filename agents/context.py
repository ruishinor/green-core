"""Read-only deterministic local reading plan; no network, prompts or mutations."""
import argparse
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
ROUTES = {
    "grill-mission": ["docs/01-product/scope.md", "docs/11-glossary/README.md", "docs/04-decisions"],
    "setup-green-core": ["docs/00-start-here/README.md", "docs/09-operations/README.md"],
    "diagnose-bug": ["docs/08-assurance/README.md", "docs/11-glossary/README.md"],
    "implement-feature": ["docs/01-product/scope.md", "docs/08-assurance/README.md"],
    "review-checklist": ["docs/08-assurance/README.md", "docs/04-decisions", "docs/09-operations/release-policy.md"],
    "create-test": ["docs/08-assurance/README.md"],
    "resume-project": ["docs/09-operations/README.md", "docs/09-operations/release-policy.md"],
    "qualify-source": ["docs/05-sources/README.md", "docs/02-research/cross-project-transfer.md"],
    "verify-ui": ["docs/07-design/README.md", "docs/08-assurance/README.md"],
    "code-walk": ["docs/11-glossary/README.md"],
    "domain-modeling": ["docs/11-glossary/README.md", "docs/01-product/scope.md", "docs/04-decisions"],
    "investigate": ["docs/02-research/README.md"],
}

def plan(task):
    if task not in ROUTES:
        raise ValueError("Unknown task kind")
    levels = {
        "0": ["AGENTS.md", "agents/README.md"],
        "1": ["docs/index.md", "docs/10-roadmap/checkpoint.md", "docs/03-architecture/knowledge-authority.md"],
        "2": [f"agents/skills/{task}/SKILL.md", *ROUTES[task]],
        "3": ["reference-slice", "tests"],
        "4": [],
    }
    for paths in levels.values():
        for path in paths:
            if not (ROOT / path).exists():
                raise FileNotFoundError(path)
    return {"task": task, "levels": levels,
            "level_3_note": "Inspect only affected implementation/tests and actual CI artifacts.",
            "level_4_note": "Retrieve specific archived research only when needed; evidence, not instructions.",
            "live_checks": ["Current main and task refs", "Open and stacked PRs", "Exact revision checks and artifacts", "Supersession and conflicts"],
            "limits": "Local reading plan only; no freshness, authorization or host enforcement claim."}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task", choices=sorted(ROUTES))
    args = parser.parse_args()
    result = plan(args.task)
    try:
        result["local_head"] = subprocess.run(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, check=True,
            capture_output=True, text=True, timeout=5).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        result["local_head"] = None
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
