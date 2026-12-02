# Polling policy and snapshot contract guard

WP-3.1 and WP-3.2, bounded reference implementation. This is not a live poller or scheduled upstream monitor.

The pure [poll policy](../../reference-slice/packages/sources/src/poll-policy.ts) requires explicit positive source-specific minimum, normal and maximum backoff intervals. It increases delay after failed, incomplete or contract-drift results, resets after a successful result and never caps a valid provider Retry-After floor. An invalid policy yields no scheduling decision. There is no default provider cadence. HTTP date and delay-seconds are supported; malformed headers do not override client backoff.

The [snapshot guard](../../reference-slice/packages/sources/src/snapshot-guard.ts) checks the adapter's decode and rejection report and stable identities before accepting a scoped complete replacement. Invalid envelopes, rejected records or ambiguous identities produce a contract-drift signal without returning partial data. A parseable empty result is not proof of coverage. The coverage input is a caller assertion that requires a separately qualified source-specific completeness contract; it must not be derived from HTTP success alone. A drift signal prompts review of upstream, decoder and local configuration; it is not proof that the provider changed.

[Tests](../../reference-slice/tests/poll-contract.test.ts) exercise the retained MET fixture, synthetic changed envelopes, duplicate identities, empty responses and delay policy. They do not poll a provider, confirm current source semantics or establish production coverage.

Remaining: qualified endpoints and contact/terms, controlled single-flight scheduler with timeout and conditional request validators bound to the exact scope, cache and not-modified reconciliation (304 without verified matching cache is failure), bounded scheduled contract checks and operator review, actual retention and dated offline UI, explicit provenance-preserving user incorporation, and integrated acceptance. No provider calls, automatic workspace changes, new data acquisition or release are authorized by this slice.

## Reference session and offline readback

The [injected-transport session](../../reference-slice/packages/sources/src/source-session.ts) adds one in-flight request per configured source scope, abort/timeout, conditional ETag retrieval, verified 304 handling and immutable in-memory last-known data. It preserves original payload retrieval time separately from the last successful validation time. Failure or incomplete replacement preserves the previous snapshot. Offline readback cannot label it current. A timed-out transport that ignores abort blocks another request until it settles; late results cannot commit. An instance is not a global rate limiter. This deliberately has no actual endpoint, timer scheduler, persistent store or user-interface integration. [Synthetic tests](../../reference-slice/tests/source-session.test.ts) exercise the timeout, late completion, validators, stale/offline and replacement boundaries. Provider-specific response-size limits, cache headers and lawful retention, global concurrency/cadence, transport qualification, persisted cache restoration and integrated UI remain outstanding.

## Explicit scheduler and contract monitoring

The [reference scheduler](../../reference-slice/packages/sources/src/source-scheduler.ts)
is explicitly started and stopped by its host. It retains an in-process due
time across pauses, schedules after completion, prevents overlap, honors long
retry floors without timer overflow, and halts on invalid delay or unexpected
poll rejection. Its status retains the latest outcome and last contract-drift
signal using the injected monotonic clock (not a wall-clock publication time).
Scheduled checks use the same session and decoder rather than a second
provider request. No automatic activation, global/multi-process rate limiter,
restart-persistent retry floor, operator notification or qualified live
transport is provided. The synthetic timer exercise is
[here](../../reference-slice/tests/source-scheduler.test.ts).

## Persistent last-known reference cache

[Source cache](../../reference-slice/packages/sources/src/source-cache.ts)
uses an explicitly supplied Web Storage-compatible port, separate from
workspace archives, items, outbox and metadata. It requires a qualified
public source/profile/scope, contract version, retention ceiling and byte
limit, plus a validator for normalized records. No raw bodies, private
coordinates, default policy or actual browser binding is enabled. One
complete snapshot is replaced in one storage write; invalid or incomplete
retrievals do not overwrite it. Restored data is always last-known until
a new successful check. A matching conditional 304 can revalidate the
snapshot but does not extend retention from the original retrieval. On
access, expired data is withheld even if storage cleanup fails. Storage
failure is separately reported from retrieval success. This is bounded
access-time expiry, not a background erasure guarantee, encryption,
multi-tab coordination or resistance to hostile same-origin scripts.
Actual storage rights, host singleton, cross-process retry persistence,
browser eviction and integrated UI remain unqualified.
[Tests](../../reference-slice/tests/source-cache.test.ts) exercise the
storage port and session together using synthetic records.

## Integrated synthetic acceptance and health readback

The session also exposes the last attempt time and the latest bounded
contract-drift reason/time in its current process. This signal is distinct
from source freshness, retrieval health and publication time, and survives
a later successful poll within that session; it is not an assertion that
the upstream provider changed. It does not retain raw exception text.
The [integrated exercise](../../reference-slice/tests/external-awareness.test.ts)
drives scheduled success, malformed data, throttling, retry floor,
conditional revalidation and offline restoration through one reference
session and storage port. No monitor is installed on a live host. The
drift history and retry floor are not persisted across process restarts.
A host must exclusively own polling, enforce source-wide concurrency and
cadence, and have an authorized operator-review workflow before activation.
