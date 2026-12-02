"""Verify the CSV ingestion and schema without persistent storage."""
import sys
from pathlib import Path

import pytest

GRAPH = Path(__file__).resolve().parents[1] / "data" / "graph_memory"
sys.path.insert(0, str(GRAPH))
from load_data import load_seed, read_rows  # noqa: E402
from query import build, lookup  # noqa: E402


def test_seed_query_and_counts():
    db = build(load_seed())
    try:
        assert dict(db.execute("SELECT * FROM graph_statistics")) == {
            "nodes": 5, "edges": 3
        }
        assert lookup(db, "demo-hub")["known"]
        assert not lookup(db, "missing")["known"]
        assert db.execute("PRAGMA database_list").fetchone()[2] == ""
    finally:
        db.close()


def test_header_rejection():
    with pytest.raises(ValueError, match="header"):
        read_rows("nodes.csv", ["wrong"])
