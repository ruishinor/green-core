# Operations and recovery

A Vercel web reference-slice deployment exists. This is not evidence of a qualified server, shared workspace or operational release. Keep local clones and independently recoverable backups; synchronisation is not a backup. Store secrets outside Git and restrict real operational data to separately governed application storage.

Review dependency updates through PRs and tests. Do not enable blind auto-merge. Prefer least-privilege workflows, pinned actions and scoped credentials. Preserve licence and ownership records as dependencies and assets are adopted. A future release must meet milestone acceptance and have a rollback path.

Repository-level settings and paid feature availability must be checked in GitHub. No claim of enforced branch rules or security scanning is made here.

[Personal workspace recovery — format v1](local-workspace-archive.md) is limited to committed local data. See the qualification register for physical-device and shared recovery gaps.

## Observed provider state

On 2 December 2026 the connected Vercel project `green-core-web` reported
production-target deployment `dpl_VSKZ5VrBd65vknYWmknUV5Kcdenp` READY,
source revision `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`. This is
provider metadata; alias lookup confirmed the same deployment. No runtime smoke was established. Preserve
existing deployment controls; do not promote an unqualified candidate.

See the [release policy](release-policy.md) for the current quota hold,
consolidated preview and production approval rules.

Later read-only provider reconciliation on 2 December 2026 found alias
`green-core-web.vercel.app` points to READY production-target deployment
`dpl_56wbCC8wjBCHAegYm3Mbz6Hqve7y`, Git source
`d1b814e3b964192b81d42a8b71b93f34e5fc1d11`. This supersedes the earlier
alias observation, not the release policy. No deployment, promotion or
runtime smoke performed by this continuation. The provider quota hold
remains active; current main is newer than that deployment.
