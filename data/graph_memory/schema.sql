PRAGMA foreign_keys = ON;
CREATE TABLE nodes (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    label TEXT NOT NULL CHECK(length(trim(label)) > 0)
);
CREATE TABLE edges (
    source TEXT NOT NULL REFERENCES nodes(id),
    target TEXT NOT NULL REFERENCES nodes(id),
    relation TEXT NOT NULL,
    provenance TEXT NOT NULL CHECK(length(trim(provenance)) > 0),
    PRIMARY KEY(source, target, relation)
);
CREATE TABLE graph_statistics (
    key TEXT PRIMARY KEY NOT NULL,
    value INTEGER NOT NULL CHECK(value >= 0)
);
