# Operations and recovery

No hosting or application deployment is established. Keep local clones and independently recoverable backups; synchronisation is not a backup. Store secrets outside Git and restrict real operational data to separately governed application storage.

Review dependency updates through PRs and tests. Do not enable blind auto-merge. Prefer least-privilege workflows, pinned actions and scoped credentials. Preserve licence and ownership records as dependencies and assets are adopted. A future release must meet milestone acceptance and have a rollback path.

Repository-level settings and paid feature availability must be checked in GitHub. No claim of enforced branch rules or security scanning is made here.

[Personal workspace recovery — proposed format v1](local-workspace-archive.md). This is a local-only candidate, not a production recovery procedure.
