# Shared server recovery — disposable rehearsal and hosting gate

WP-2.1 / WP-3.5 / WP-3.8; GC-Q11 and GC-Q14. The research server remains
loopback-only and rejects production startup. No hosting choice, real
account, remote backup or change to the release gate is authorized here.

## Exercise

The [isolated restore workflow](../../.github/workflows/server-restore-rehearsal.yml)
uses two newly created databases in a disposable PostgreSQL 18/PostGIS 3.6
runner service, with separate owner and restricted runtime roles. The
[fixture script](../../reference-slice/scripts/restore-rehearsal.ts)
requires fixed loopback database names, explicit opt-in and non-production
mode. It creates a synthetic exercise with an item, operation history,
conflict, revoked membership and test sessions; takes a custom-format
logical dump; restores it into a separate database with roles and grants
preserved. It checks selected logical records, geometry, migration hashes,
operation idempotency and sequence continuation. It invalidates restored
sessions before testing sign-in, stale-cookie denial, revoked membership
and RLS. Only aggregate results and synthetic backup digest enter logs;
neither backup nor ephemeral fixture state is uploaded. Run evidence is
required before reporting the rehearsal as passed.

## Qualification boundaries

This is a same-version logical-restore rehearsal, not host selection,
encrypted backup qualification, point-in-time recovery, real account
verification or safe automatic resynchronization after data loss. A
restored snapshot may predate a revocation, deletion, credential change
or operation acknowledged by the old server. Do not expose it to clients
or replay stale local edits automatically.

Before any real pilot, select an approved host and jurisdiction, data
processor agreement, cost and support owner. Verify private database
network access, TLS, independent least-privilege runtime and migration
credentials, secret rotation, health/readiness, logs without user content,
versioned migration and rollback, encrypted independent backup access,
retention/erasure and recovery-time/data-loss targets. Restore to an
isolated environment; reconcile all post-snapshot revocations and erasures
from an independently durable record, revoke restored sessions, check
migration and application versions, validate workspace isolation, compare
client/server sequence epochs and make any re-push a separately approved
recovery exercise. Do not open the host to real users until these criteria
and the pilot agreement are accepted. Keep the existing public personal
web deployment separate.

See [release policy](release-policy.md), [qualification register](../08-assurance/qualification-register.md)
and [roadmap](../10-roadmap/product-milestones.md).
