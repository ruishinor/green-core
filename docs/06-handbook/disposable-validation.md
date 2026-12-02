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
hosted workflow uses `playwright install --with-deps chromium webkit`.
Review any requested installation and local privileges first. If unavailable,
use the existing GitHub workflow; do not silently replace WebKit with
Chromium. The tested mobile profiles emulate browser engines and viewport
conditions; they are not physical Android/iPhone devices.

For local UI work only, `npm run dev -w @gc/web` starts Vite; keep the
default local binding. A dev server is not the built PWA and does not
establish service-worker or release acceptance.

## 4. Evidence and failure handling

Record the exact Git revision, OS/architecture, Node/npm versions, actual
database and PostGIS versions, commands and exit statuses, first failed
step, test counts and unexecuted checks. Preserve synthetic logs without
credentials. The hosted workflow also runs the component probes with a
separate pinned TypeScript compiler and both dependency audits; this local
subset does not claim those checks were executed. Use the
[preflight](../../agents/playbooks/candidate-preflight.md) and
[shipping procedure](../../agents/playbooks/shipping.md).

WP-0.3 remains partial until actual fresh Linux and Windows setup/database
runs are observed. Do not equate this written procedure, WSL-only execution,
the Linux hosted pass or emulated browsers with native Windows or physical
device acceptance. No preview, production deployment or shared pilot is
authorized by this recipe.
