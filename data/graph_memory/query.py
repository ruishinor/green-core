"""Build/query an ephemeral graph from the fixed, synthetic development seed."""
import argparse
import json
from pathlib import Path
import sqlite3

SEED = Path(__file__).with_name("seed.json")


def build(seed):
    if seed.get("classification") != "synthetic-only":
        raise ValueError("Only the synthetic experiment is supported")
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("PRAGMA temp_store = MEMORY")
        db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        with db:
            db.executemany("INSERT INTO nodes VALUES (:id, :kind, :label)", seed["nodes"])
            db.executemany(
                "INSERT INTO edges VALUES (:source, :target, :relation, :provenance)",
                seed["edges"],
            )
            db.executemany("INSERT INTO graph_statistics VALUES (?, ?)", [
                ("nodes", len(seed["nodes"])), ("edges", len(seed["edges"]))
            ])
        return db
    except BaseException:
        db.close()
        raise


def lookup(db, node_id):
    known = db.execute(
        "SELECT 1 FROM nodes WHERE id = ?", (node_id,)
    ).fetchone() is not None
    rows = db.execute("""SELECT source, target, relation, provenance FROM edges
                         WHERE source = ? OR target = ?
                         ORDER BY source, target, relation""", (node_id, node_id)).fetchall()
    return {"classification": "synthetic-only", "known": known,
            "relationships": [
                dict(zip(("source", "target", "relation", "provenance"), row))
                for row in rows
            ],
            "warning": "Fictitious experiment; not operational information."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    args = parser.parse_args()
    db = build(json.loads(SEED.read_text(encoding="utf-8")))
    try:
        print(json.dumps(lookup(db, args.node), indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
