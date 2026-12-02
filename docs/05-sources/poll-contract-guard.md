# Polling policy and snapshot contract guard

WP-3.1 and WP-3.2, bounded reference implementation. This is not a live poller or scheduled upstream monitor.

The pure [poll policy](../../reference-slice/packages/sources/src/poll-policy.ts) requires explicit positive source-specific minimum, normal and maximum backoff intervals. It increases delay after failed, incomplete or contract-drift results, resets after a successful result and never caps a valid provider Retry-After floor. An invalid policy yields no scheduling decision. There is no default provider cadence. HTTP date and delay-seconds are supported; malformed headers do not override client backoff.

The [snapshot guard](../../reference-slice/packages/sources/src/snapshot-guard.ts) checks the adapter's decode and rejection report and stable identities before accepting a scoped complete replacement. Invalid envelopes, rejected records or ambiguous identities produce a contract-drift signal without returning partial data. A parseable empty result is not proof of coverage. The coverage input is a caller assertion that requires a separately qualified source-specific completeness contract; it must not be derived from HTTP success alone. A drift signal prompts review of upstream, decoder and local configuration; it is not proof that the provider changed.

[Tests](../../reference-slice/tests/poll-contract.test.ts) exercise the retained MET fixture, synthetic changed envelopes, duplicate identities, empty responses and delay policy. They do not poll a provider, confirm current source semantics or establish production coverage.

Remaining: qualified endpoints and contact/terms, controlled single-flight scheduler with timeout and conditional request validators bound to the exact scope, cache and not-modified reconciliation (304 without verified matching cache is failure), bounded scheduled contract checks and operator review, actual retention and dated offline UI, explicit provenance-preserving user incorporation, and integrated acceptance. No provider calls, automatic workspace changes, new data acquisition or release are authorized by this slice.
