# SPDX-License-Identifier: MIT
"""Load only the repository's approved synthetic CSV fixtures into memory."""
import argparse
import csv
import json
from pathlib import Path

from query import build, lookup

ROOT = Path(__file__).resolve().parent


def read_rows(name, fields):
    with (ROOT / name).open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames != fields:
            raise ValueError("Unexpected CSV header")
        rows = list(reader)
        if any(set(row) != set(fields) or
               any(not value or not value.strip() for value in row.values())
               for row in rows):
            raise ValueError("Incomplete CSV row")
        return rows


def load_seed():
    seed = {
        "classification": "synthetic-only",
        "nodes": read_rows("nodes.csv", ["id", "kind", "label"]),
        "edges": read_rows("edges.csv", [
            "source", "target", "relation", "provenance"
        ]),
    }
    # Classification is not inferred from arbitrary user-supplied content.
    # Require exact equality with the separately reviewed synthetic fixture.
    approved = json.loads((ROOT / "seed.json").read_text(encoding="utf-8"))
    if seed != approved:
        raise ValueError("CSV differs from approved synthetic seed")
    return seed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node")
    args = parser.parse_args()
    db = build(load_seed())
    try:
        print(json.dumps(lookup(db, args.node), indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
