# Source readback contract — qualification candidate

WP-2.4 / WP-3.1 / WP-3.2 / WP-3.11 / WP-3.12. This contract is pure
and has no fetch, timer, provider or storage implementation.

A source-specific acquisition adapter must distinguish a fully validated
response for a qualified coverage/snapshot contract from an incomplete
response or a failed attempt. HTTP success alone is not completeness;
rejected items, unverified pagination, unknown scope or unresolved
replacement semantics prevent a completeness claim. A complete empty
response may support a scoped no-active-reports statement only once the
provider's coverage and report filtering have independently qualified.
It must never mean normal operation or safety.

Keep the last complete retrieval timestamp separate from the latest
attempt, source-issued publication time and per-notice validity. The
pure readback classifies retrieval, timestamp freshness and presentation
separately. A failure or incomplete response must not replace the last
complete snapshot. A restored cache, offline view, stale snapshot or
failed/incomplete latest check can only be presented as dated last-known
information, not as current. Invalid/missing/future timestamps,
inconsistent chronology and invalid freshness thresholds fail closed.
A threshold must be qualified per source; there is no universal default.
Notice status, scope, validity and warning-area relation remain separate.

This contract does not implement atomic storage, polling, UI, provider
health, live completeness validation or cached report retention.
Those require source-specific acquisition and acceptance. Synthetic
unit tests exercise the boundaries without enabling a feed.
