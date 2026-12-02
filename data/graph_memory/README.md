# Synthetic relationship graph experiment

Development-only experiment inspired by Glitch Cat Club's graph-memory-starter.
Original Python and SQLite implementation; no imported code or hooks.
This is not an operational inventory or planning service. All records are
fictitious; no real coordinates, identities, resources or availability claims.

Run `python3 data/graph_memory/load_data.py demo-hub` from the checkout.
The command validates the bundled CSV files against the approved JSON seed,
initializes a fresh in-memory database using schema.sql, populates nodes,
edges and graph_statistics, and returns typed relationships with provenance.
The original query.py command remains compatible. Unknown IDs give an explicit
empty result. The graph cannot answer routing, nearest-resource or safety
questions.

## Data boundary

No persistent database or unrestricted ingestion is supported. SQLite memory
and temporary tables stay in memory; the host must also protect swap, crash
dumps and logs. Standard SQLite does not provide database encryption at rest.
Persistent storage requires a separately qualified encryption mechanism,
key management, access, retention and backup controls before enablement.
No real shelter locations or teams are permitted in this experiment. The
CSV represents a fictional shelter and fictional response team without
geographic coordinates. The loader is MIT licensed; this does not relicense
the rest of Green Core.

Evaluate typed relationship retrieval against direct JSON or Markdown before
expansion. The canonical product domain store remains separate.
