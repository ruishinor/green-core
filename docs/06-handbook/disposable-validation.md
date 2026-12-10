# Run the reference slice locally — disposable validation

WP-0.2/WP-0.3 and GC-Q07/Q11/Q12/Q13. This procedure is derived from the
existing [reference intake workflow](../../.github/workflows/reference-intake.yml),
[package scripts](../../reference-slice/package.json),
[database bootstrap](../../reference-slice/scripts/dev-db-setup.sql) and
[test reset guard](../../reference-slice/tests/global-setup.ts) at
[8738b45](https://github.com/ruishinor/green-core/commit/8738b45e91ffba87b5b3e41cab9125573ea81ce2).
It does not change the application or qualify a new stack.

The hosted Linux workflow used Node 26.14.0 and the PostGIS image
`postgis/postgis:18-3.6`. The actual integrated
[run 46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128)
passed all five jobs, including 91 integration and 96 emulated browser tests.
The tested virtual merge and 8738b45 share the same tree (see the
[checkpoint](../10-roadmap/checkpoint.md)). The commands below are a
local reproduction procedure, not evidence of execution on a contributor's
machine. In particular, Windows setup is **not yet qualified**.

## 1. Confirm the checkout and prepare

Use an authorized checkout. Do not run against a production database,
a shared developer database, real member records or an existing browser
profile containing important data. Read the current standing instructions
and inspect the lockfile and scripts before installing anything.
From the repository root:

```text
git status --short
git rev-parse HEAD
node --version
npm --version
cd reference-slice
npm ci --ignore-scripts
node scripts/assemble-basemap.mjs
npm run typecheck
```

The Node engine requirement is >=24.11; prefer the exact hosted version
for reproduction. The map assembly verifies the pinned parts and complete
fixture; do not download an alternative dataset if it fails. A failed
install or hash check is a blocker, not a reason to modify the lockfile or
remove verification. Browser UI-only development does not need the database.

## 2. Optional isolated database integration exercise

Only use an empty, dedicated PostgreSQL/PostGIS instance on local port
5432. The integration setup **drops and recreates `greencore_test`**.
The guard checks loopback, the `postgres` database, no URL parameters
and explicit reset permission; it cannot know whether the loopback server
contains important data. The fixed test URLs use `localhost:5432`.
Do not change the guard or repoint an existing database.

If a compatible Docker environment is already installed and authorized,
first inspect `docker ps -a` and verify that neither the name
`gc-local-validation` nor port 5432 is in use (including non-container
services). Do not stop an unrelated database. Use a new disposable container
with no host data volume. The synthetic password below is the local CI
fixture value, never a real secret or production configuration.
Commands are shared between POSIX shell and PowerShell, from
`reference-slice/`:

```text
docker run --rm -d --name gc-local-validation -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=gc_ci_only postgis/postgis:18-3.6
docker port gc-local-validation
docker exec gc-local-validation pg_isready -U postgres
docker cp scripts/dev-db-setup.sql gc-local-validation:/tmp/dev-db-setup.sql
docker exec gc-local-validation psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f /tmp/dev-db-setup.sql
```

If readiness is not confirmed, inspect the named container's logs before
continuing. Confirm the port publication and the dedicated instance:
never substitute an unrelated container. The bootstrap creates the owner
and restricted app roles and the test database/extensions; the test global
setup subsequently recreates the database and runs the actual migrations.
Do not manually remove migration checksums or rewrite applied migrations.

POSIX shell (Linux/macOS or a suitably configured WSL shell):

```sh
GC_TEST_ADMIN_URL=postgres://postgres:gc_ci_only@127.0.0.1:5432/postgres GC_ALLOW_TEST_DB_RESET=1 npm test
```

Windows PowerShell (use the same disposable instance):

```powershell
$env:GC_TEST_ADMIN_URL = 'postgres://postgres:gc_ci_only@127.0.0.1:5432/postgres'
$env:GC_ALLOW_TEST_DB_RESET = '1'
try {
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Integration tests failed' }
} finally {
    Remove-Item Env:GC_ALLOW_TEST_DB_RESET, Env:GC_TEST_ADMIN_URL -ErrorAction SilentlyContinue
}
```

Run the test only from a disposable validation shell with no existing
reset configuration. If the shell has existing values, use a fresh shell.
If Docker/WSL networking, architecture or localhost resolution fails,
record that as an environment limitation. Never broaden binding to all
interfaces, change the test reset guard or use a remote database to make
the test pass. The reference server rejects production startup.

After tests complete, stop **only** the disposable container you created:

```text
docker stop gc-local-validation
```

The container uses `--rm`; the synthetic instance is disposable.
No real database recovery or retention exercise is established by this
procedure.

## 3. Browser and publication validation

Use a separate test browser profile. The checked-in Playwright
configuration starts the required local preview server.
From `reference-slice/`:

```text
npm run build
node --test scripts/check-web-publication.test.mjs
node scripts/check-web-publication.mjs
npx --no-install playwright install chromium webkit
npm run e2e
```

Linux runners may need Playwright's browser system dependencies; the
hosted jobs install only the browser each job needs (`--with-deps`).
Review any requested installation and local privileges first. If unavailable,
use the existing GitHub workflow; do not silently replace WebKit with
Chromium. For one failing spec in one profile, run the
[browser diagnostic](../../.github/workflows/browser-diagnostic.yml)
workflow on the branch instead of pushing a temporary branch. Playwright
uses `GC_PW_WORKERS` workers, or half the CPU cores when it is unset. The tested mobile profiles emulate browser engines and viewport
conditions; they are not physical Android/iPhone devices.

For local UI work only, `npm run dev -w @gc/web` starts Vite; keep the
default local binding. A dev server is not the built PWA and does not
establish service-worker or release acceptance.

## 4. Evidence and failure handling

Record the exact Git revision, OS/architecture, Node/npm versions, actual
database and PostGIS versions, commands and exit statuses, first failed
step, test counts and unexecuted checks. Preserve synthetic logs without
credentials. `npm run preflight` runs the consumer sweep, the component
probes (with their pinned TypeScript compiler), typecheck, integration
tests when the disposable database is configured, build and the
documentation check, and prints what it did not run. The hosted workflow
also runs both dependency audits and every browser profile; the local
subset does not claim those checks were executed. Use the
[preflight](../../agents/playbooks/candidate-preflight.md) and
[shipping procedure](../../agents/playbooks/shipping.md).

WP-0.3 remains partial until actual fresh Linux and Windows setup/database
runs are observed. Do not equate this written procedure, WSL-only execution,
the Linux hosted pass or emulated browsers with native Windows or physical
device acceptance. No preview, production deployment or shared pilot is
authorized by this recipe.


## Runner allocation incident — 2 December 2026

Reconciled against main `363d67b180a98913c58bcb15ea653bc5fe219341`.
Distinguish an actual failed application check from a job that never ran.
Read the run's jobs endpoint and record runner assignment, steps, exact
head, conclusion and any available check annotations. A missing log
alone is not sufficient to diagnose the failure.

- [46884867781](https://github.com/ruishinor/green-core/actions/runs/46884867781):
  #112 storage-status head `6d46c8447651d8e96ccfbf0b9f87f6e331a09b64`;
  93 integration and 100 browser passes, two WebKit storage assertions
  failed. Both final aggregate jobs had no steps. The later #119 and #127
  candidates change the synthetic StorageManager fixture and verify its
  behaviour before UI assertions; a correction is proposed, not verified.
- [46885638637](https://github.com/ruishinor/green-core/actions/runs/46885638637):
  the earlier #119 application job passed typecheck, build, 93 integration,
  99 browser tests and full dependency audit (zero findings), including the
  emulated WebKit colour/style benchmark. Aggregate required jobs failed
  without steps. This result does not qualify the newer integrated branch.
- [46887757893](https://github.com/ruishinor/green-core/actions/runs/46887757893):
  #128 restore rehearsal failed twice before runner assignment, no steps
  or usable logs. No restore actually ran.
- [46891692844](https://github.com/ruishinor/green-core/actions/runs/46891692844):
  an unrelated later candidate likewise had no assigned runner or steps.
  Other candidate failures have the same pattern. The public
  [GitHub status page](https://www.githubstatus.com/) reported Actions
  operational and no incident on 2 December at retrieval. The account
  allowance, budget, payment or service-side allocation cause is not
  established. Connected repository access does not expose the required
  owner billing, runner settings or check-run annotation endpoints.

- 9 December 2026 recurrence: [48231329209](https://github.com/ruishinor/green-core/actions/runs/48231329209)
  and both attempts of [48232266386](https://github.com/ruishinor/green-core/actions/runs/48232266386)
  (#178) failed with zero steps. This time the `docs` check-run annotation
  was readable and states the cause: "recent account payments have failed
  or your spending limit needs to be increased". Read the annotation
  (`check-runs/{id}/annotations`) first; it can classify the failure
  without owner billing access.

### Recovery order

1. Stop repeated identical hosted retries and unnecessary parallel candidate
   pushes while the allocation failure is known. Preserve all branches,
   review findings and successful application logs. Do not close or
   merge a candidate merely because a separate application job passed.
2. Most likely cause (owner experience, about 19 of 20 cases): the
   repository is private and the account's Actions usage is exhausted.
   On 10 December 2026 the owner made the repository public, which
   removes the private-repository allowance from the path. Owner only;
   agents do not change repository visibility.
3. Otherwise, account owner: open GitHub Settings, Billing and licensing, Usage,
   Budgets and alerts, and Payment information. Check Actions included
   compute usage, any stop-usage budget, overdue payments, and the
   exact message on the failed run's summary. See
   [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
   and [budgets](https://docs.github.com/en/billing/how-tos/set-up-budgets).
   No budget increase, payment or plan change is authorized by this
   runbook. If the account is within allowance and has no payment or policy
   restriction, open GitHub Support with the run URLs, no-runner/zero-step
   evidence and UTC failure interval; do not send credentials.
4. Once the restriction is resolved, run one existing documentation-only
   candidate through the unchanged aggregate gate. Confirm a runner,
   executed steps, successful required status and correct current base.
   If it still fails before allocation, stop and return to account support.
5. Reconcile overlapping application candidates before running full suites.
   Use #127 and #136 for complementary personal-workspace work, #109 for
   basemap palette, #71 for online nationwide mapping, #124/#137 for offline
   integrity/measurement, and #139 for consolidated shared recovery.
   Inspect actual ancestry and changed inputs rather than trusting PR titles.
   Preserve the storage success/denial assertions, authored-colour persistence,
   staged geometry cancellation and atomic save, and source/privacy controls.
   Run current integrated typecheck/build/browser/audits and required docs
   checks; record exact tested tree before merging. Recheck after merge.
5. Local execution is useful for independent checks but not a substitute for
   required GitHub status. On the isolated assistant runtime, Node 22.16.0
   (below the supported project minimum), no DNS, no installed dependencies,
   no PostgreSQL or Docker: seven supplemental Node assertions passed on
   exact Git-blob-matched source files `storage-estimate.ts`
   (`d08858c61f3847b1ba4b79544fcdd2fdaeecf6b6`, #112) and
   `measure-offline-package.mjs`
   (`93a180d3d47431321e0ed35bf701d7fa061e767a`, #137).
   Scope: synthetic numeric storage cases, synthetic PMTiles header bounds,
   overlaps, invalid zoom, stream byte count and SHA-256, truncated file.
   No actual region fixture, WebKit storage API, React, full app or hosted
   runner qualification was executed. The normal required gate remains intact.

The release quota hold remains in force. Do not change protection, spend
money, expose real data, register an unqualified runner or deploy to
Vercel to work around this incident.
