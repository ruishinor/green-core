# Synthetic relationship graph experiment

Development-only experiment inspired by Glitch Cat Club's graph-memory-starter; original Python/SQLite implementation, no imported code or hooks. It is not an asset registry, alert feed, operational planning service or source of truth. All nodes are fictitious, no coordinates, identities, real resources or availability claims. Do not substitute live data.

Run `python3 data/graph_memory/query.py demo-hub` from the checkout. The program builds an in-memory SQLite database from the fixed synthetic seed, then returns direct typed relationships with provenance. No database is written, no network, no model or external packages. Unknown IDs produce an explicit empty result; an unavailable fact is not evidence of absence. The experiment deliberately does not answer nearest-resource, routing, availability or safety questions.

Evaluate whether typed links actually help an agent answer a bounded development question compared with reading the JSON/Markdown directly. Only introduce multi-hop retrieval, persistent storage, real geographic data or hooks after demonstrated need, separate source qualification and access/retention design. The product's canonical domain store remains separate.
