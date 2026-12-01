"""Minimal dependency-free documentation baseline check."""
from pathlib import Path
import subprocess
import sys
import re
from urllib.parse import unquote

root = Path(__file__).resolve().parents[1]
required = ("README.md", "AGENTS.md", "docs/index.md",
            "docs/01-product/scope.md", "docs/03-architecture/knowledge-authority.md",
            "docs/04-decisions/GC-ADR-001.md", "docs/10-roadmap/checkpoint.md")
errors = []
for name in required:
    path = root / name
    if not path.is_file() or not path.read_text(encoding="utf-8").strip():
        errors.append(f"Missing or empty: {name}")
for path in [root / "README.md", root / "AGENTS.md", *sorted((root / "docs").rglob("*.md")), *sorted((root / "agents").rglob("*.md")), *sorted((root / "data/graph_memory").rglob("*.md")), root / "research/agent-skills-audit.md"]:
    if not path.is_file():
        continue
    for target in re.findall(r"\]\(([^)\s]+)\)", path.read_text(encoding="utf-8")):
        if target.startswith(("#", "http:", "https:", "mailto:")):
            continue
        candidate = (path.parent / unquote(target.split("#", 1)[0])).resolve()
        if not candidate.is_relative_to(root) or not candidate.exists():
            errors.append(f"{path.relative_to(root)}: broken/outside link {target}")
if errors:
    raise SystemExit("\n".join(errors))
print("Documentation baseline passed (required files and simple relative links).")

subprocess.run([sys.executable, str(root / "tests/test_agent_tools.py")], cwd=root, check=True)
