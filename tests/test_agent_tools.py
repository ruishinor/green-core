"""Dependency-free engineering-layer contract tests, selected by engineering CI."""
import importlib.util
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

context = load("gc_context", "agents/context.py")

class EngineeringTools(unittest.TestCase):
    def test_skill_routes_and_metadata(self):
        actual = {p.parent.name for p in (ROOT / "agents/skills").glob("*/SKILL.md")}
        self.assertEqual(actual, set(context.ROUTES))
        for name in actual:
            path = ROOT / "agents/skills" / name / "SKILL.md"
            raw = path.read_text(encoding="utf-8")
            parts = raw.split("---", 2)
            self.assertEqual(parts[0], "")
            self.assertRegex(name, r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
            self.assertLessEqual(len(name), 64)
            self.assertIn(f"name: {name}\n", parts[1])
            description = re.search(r"^description: (.+)$", parts[1], re.M)
            self.assertIsNotNone(description)
            self.assertLessEqual(len(description.group(1)), 1024)
            plan = context.plan(name)
            self.assertEqual(set(plan["levels"]), {"0", "1", "2", "3", "4"})
            self.assertEqual(plan["levels"]["4"], [])
            self.assertIn(f"agents/skills/{name}/SKILL.md", plan["levels"]["2"])

    def test_unknown_route(self):
        with self.assertRaises(ValueError):
            context.plan("../secret")

    def test_resume_cli_and_archive_boundary(self):
        result = subprocess.run([sys.executable, str(ROOT / "agents/context.py"), "resume-project"],
                                cwd=ROOT, capture_output=True, text=True, check=True, timeout=15)
        plan = json.loads(result.stdout)
        self.assertEqual(plan["task"], "resume-project")
        self.assertIn("AGENTS.md", plan["levels"]["0"])
        self.assertIn("docs/10-roadmap/checkpoint.md", plan["levels"]["1"])
        self.assertIn("docs/03-architecture/knowledge-authority.md", plan["levels"]["1"])
        self.assertIn("agents/skills/resume-project/SKILL.md", plan["levels"]["2"])
        for level in ("0", "1", "2", "3"):
            self.assertFalse(any(p.startswith("research-archive/") for p in plan["levels"][level]))
        self.assertIn("Current main and task refs", plan["live_checks"])
        self.assertIn("no freshness", plan["limits"])
        head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, timeout=5)
        if head.returncode == 0:
            self.assertEqual(plan["local_head"], head.stdout.strip())
        bad = subprocess.run([sys.executable, str(ROOT / "agents/context.py"), "../secret"],
                             cwd=ROOT, capture_output=True, text=True, timeout=15)
        self.assertNotEqual(bad.returncode, 0)
        self.assertEqual(bad.stdout, "")

    def test_manifest_disabled(self):
        manifest = json.loads((ROOT / "agents/environment.json").read_text())
        self.assertIs(manifest["enabled"], False)
        self.assertIsNone(manifest["host"])
        self.assertIs(manifest["permissions"]["deploy"], False)

class GraphTools(unittest.TestCase):
    def test_graph_and_unknown(self):
        graph = load("gc_graph", "data/graph_memory/query.py")
        seed = json.loads(graph.SEED.read_text())
        db = graph.build(seed)
        try:
            result = graph.lookup(db, "demo-hub")
            self.assertTrue(result["known"])
            self.assertEqual({r["relation"] for r in result["relationships"]},
                             {"stores-example", "assigned-example"})
            self.assertTrue(all(r["provenance"] for r in result["relationships"]))
            self.assertEqual(graph.lookup(db, "missing")["relationships"], [])
            self.assertFalse(graph.lookup(db, "' OR 1=1 --")["known"])
        finally:
            db.close()

    def test_graph_rejects_invalid(self):
        graph = load("gc_graph", "data/graph_memory/query.py")
        seed = json.loads(graph.SEED.read_text())
        seed["edges"][0]["target"] = "missing"
        with self.assertRaises(sqlite3.IntegrityError):
            graph.build(seed)
        seed["classification"] = "live"
        with self.assertRaises(ValueError):
            graph.build(seed)

if __name__ == "__main__":
    unittest.main()
