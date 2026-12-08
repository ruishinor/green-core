# Actual Green Core, without game geometry
This lab supplies two original test/launcher files, not a fork. Both call the browser shipped by your Playwright installation against an unmodified, locally built Green Core web app. Never point them at production. Only the owner on a private computer should use the persistent launcher, and only for nonsensitive, self-authored text. Do not recruit testers or sign in. The application terms and release policy still apply. The test runner creates synthetic records only.

## Reproduce the pinned baseline
Use an ordinary user account, Git, npm and Node 26.14.0 (the tested version). If a locked version is unavailable, stop and record the error rather than substituting latest. Read the standing instructions and repository checkpoint. Make a separate local copy, not a working branch of your current project. A checked-out commit is not a request to merge or deploy. Prerequisite: the local port 4189 is free. Do not use any existing Green Core profile, API, database or credentials.

```sh
git clone https://github.com/ruishinor/green-core.git gc-v2-owner-copy
cd gc-v2-owner-copy
git checkout --detach 51f386891765ac080c0c8a84913edc36f81ab5bd
git rev-parse HEAD
cd reference-slice
# Start in a clean shell with no local .env files, API proxy, E2E or Vite communication flags.
unset VITE_COMM VITE_E2E GC_API_PROXY
npm ci --no-audit --no-fund --ignore-scripts
npm run build
# If needed for the runner: install the browser matching the locked Playwright.
npx --no-install playwright install chromium
npm run preview -w @gc/web -- --host 127.0.0.1 --port 4189
```

In another terminal, change into the same reference-slice directory and use the absolute path where you unpacked this package. The runner resolves Playwright from that current directory; no copied Green Core code and no global npm packages are required. On Windows run the equivalent commands in a compatible shell; native Windows/macOS were not exercised in this study. No PostgreSQL or Docker is used.

```sh
node /absolute/path/to/reference-lab/green-core-test/mapless.cjs
node /absolute/path/to/reference-lab/green-core-test/play-private.cjs --smoke
# Optional owner-only visible window (requires a graphical desktop):
node /absolute/path/to/reference-lab/green-core-test/play-private.cjs
```

If the matching browser is already installed elsewhere, the optional environment variable GC_TEST_CHROMIUM takes its executable path. The smoke flag uses a temporary profile; the visible launcher uses a dedicated directory .green-core-game-notes-v2 under the user's home and refuses an unrecognized existing directory. Close the window or press Enter in its terminal. Keep the same port and profile for the next session. Do not open the preview in your ordinary browser; it is a normal web bundle that can otherwise contact terrestrial map sources. The launcher blocks page HTTP(S) except the loopback origin, blocks its API path, WebSockets and service workers. This does not isolate malicious software/OS/browser updates or encrypt a device; this is a research aid, not a hardened browser.

## What to try
In Liste → Legg til notat, write the zone or landmark in Tittel and the reason to return in Notat. Choose Lagre. Use Plan → Legg til oppgave for something you intend to act on; the square toggles completion. Return to Liste and search a word from the title. Do not create a coordinate, fake Norway point, physical address, private contact or map layer. Game records are distinguishable by this dedicated origin/profile and your text; the Green Core backup itself is not a special game format. Keep any exported JSON in a dedicated local folder, never import it in your civilian workspace, and never send the whole archive to friends. It can contain unrelated personal fields when taken from a different profile.

Backup and rollback: Workspace and files → workspace backup → download. Keep a second local copy if the content matters. Restore only into a fresh private experimental profile, from a file you recognize; the product refuses a nonempty destination. Deleting a profile does not delete exported files. Stop the local preview with Ctrl+C, close the launcher, export anything to retain, then use the OS file manager to remove only the dedicated research profile and disposable clone. The launcher does not wipe the real profile. Never clear all site data in your ordinary browser.

## Evidence boundary
The test runner uses UI actions to create and retrieve synthetic text, query the actual UI for the unavailable dedicated label, toggle task status, download a native archive, reject a foreign envelope, restore the native archive into another fresh browser context, and reject overwrite. It blocks service workers so it does not prove offline shell startup. A second isolated browser context is not another physical device, and a negative fixture does not establish that arbitrary disguised GeoJSON is safe. Run only the trusted fixture against a clean app. Verification output and versions are in the package verification record.
