import { test as base, expect, type BrowserContext } from "@playwright/test";
import { createServer, request } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve, sep, extname } from "node:path";
import { tmpdir } from "node:os";
import type { AddressInfo } from "node:net";

// Installed/ordinary PWA storage is the contract under exercise. Playwright's
// default WebKit context is ephemeral, where Cache Storage can disappear on
// reload (upstream microsoft/playwright#41618 and #41701). Use a fresh,
// disposable persistent profile; retain the same device emulation settings.
// Other specs still exercise ordinary isolated contexts and storage failures.
const test = base.extend({
  context: async ({ playwright, browserName }, use, info) => {
    const profile = mkdtempSync(join(tmpdir(), "gc-worker-profile-"));
    const { viewport, screen, deviceScaleFactor, isMobile, hasTouch, userAgent } = info.project.use;
    let context: BrowserContext | undefined;
    try {
      context = await playwright[browserName].launchPersistentContext(profile, {
        viewport, screen, deviceScaleFactor, isMobile, hasTouch, userAgent,
      });
      await use(context);
    } finally {
      try { await context?.close(); }
      finally { rmSync(profile, { recursive: true, force: true }); }
    }
  },
});

// Independently build B from the same source with a different test-only JS
// marker. Serve the real A and B emitted HTML, worker and hashed assets;
// fail one required B script request during install. The map fixture is unchanged.
test("failed shell update preserves A; complete B waits for A clients to close", async ({ page, context }) => {
  test.setTimeout(150_000);
  const dist = new URL("../apps/web/dist/", import.meta.url);
  const root = new URL("../", import.meta.url);
  const mapManifest = JSON.parse(readFileSync(new URL("test-assets/basemap/manifest.json", root), "utf8")) as { filename: string; sha256: string; size: number };
  const mapPath = "/basemap/" + mapManifest.filename;
  const originalHtml = readFileSync(new URL("index.html", dist), "utf8");
  const swA = readFileSync(new URL("sw.js", dist), "utf8");
  const output = mkdtempSync(join(tmpdir(), "gc-worker-b-"));
  let htmlB: string, swB: string, missingPath: string;
  try {
    execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build", "-w", "@gc/web", "--", "--outDir", output], {
      cwd: root, env: { ...process.env, VITE_E2E: "1", VITE_E2E_GENERATION: "B" },
      timeout: 90_000, stdio: "pipe",
    });
    htmlB = readFileSync(join(output, "index.html"), "utf8");
    swB = readFileSync(join(output, "sw.js"), "utf8");
    const entry = (html: string) => {
      const script = html.match(/<script[^>]+src=["']([^"']+[.]js)["']/i)?.[1];
      if (!script) throw new Error("Missing built application script");
      return new URL(script, "http://localhost").pathname;
    };
    missingPath = entry(htmlB);
    expect(missingPath).not.toBe(entry(originalHtml));
    expect(swB).not.toBe(swA);
    expect(swB).toContain(missingPath.slice(1));
  } catch (error) {
    rmSync(output, { recursive: true, force: true });
    throw error;
  }
  let generation: "A" | "B" = "A", missing = true, missingRequests = 0;
  let denyMapNetwork = false, denyAllNetwork = false, deniedMapRequests = 0;
  const media: Record<string, string> = {
    ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css",
    ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json",
  };
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    const send = (status: number, type: string, body: string | Buffer) => {
      res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    // The loopback server itself refuses a replacement map once A is verified.
    // Do not depend on browser offline emulation to exclude a repair download.
    if (denyMapNetwork && path === mapPath) {
      deniedMapRequests++;
      return send(503, "text/plain", "synthetic map network unavailable");
    }
    if (denyAllNetwork) return send(503, "text/plain", "synthetic origin unavailable");
    if (path === "/" || path === "/index.html") return send(200, "text/html", generation === "A" ? originalHtml : htmlB);
    if (path === "/sw.js") return send(200, "application/javascript", generation === "A" ? swA : swB);
    if (generation === "B" && path === missingPath && missing) {
      missingRequests++; return send(503, "text/plain", "synthetic interrupted publication");
    }
    if (generation === "B") {
      const target = resolve(output, "." + path), contentType = media[extname(target)];
      if (contentType && target.startsWith(output + sep) && existsSync(target) && statSync(target).isFile())
        return send(200, contentType, readFileSync(target));
    }
    // Reuse the already-running Vite preview for real assets and Range responses.
    const proxy = request(new URL(req.url ?? "/", "http://localhost:4173"),
      { method: req.method, headers: { ...req.headers, host: "localhost:4173" } },
      upstream => { res.writeHead(upstream.statusCode ?? 502, upstream.headers); upstream.pipe(res); });
    proxy.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(proxy);
  });
  const attachWorkerState = async (target: typeof page, phase: string) => {
    const snapshot = await target.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const keys = await caches.keys();
      const maps = [];
      for (const name of keys.filter(key => key.startsWith("gc-basemaps"))) {
        const cache = await caches.open(name);
        const entries = [];
        for (const request of await cache.keys()) {
          const response = await cache.match(request);
          if (!response) continue;
          const bytes = await response.arrayBuffer();
          const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
          entries.push({ path: new URL(request.url).pathname, status: response.status, size: bytes.byteLength, hash });
        }
        maps.push({ name, entries });
      }
      return { generation: document.documentElement.getAttribute("data-gc-test-generation"), basemap: document.querySelector("[data-basemap]")?.getAttribute("data-basemap"), active: reg?.active?.state, waiting: reg?.waiting?.state, installing: reg?.installing?.state, controller: navigator.serviceWorker.controller?.state, keys, maps };
    });
    await test.info().attach(phase, { body: JSON.stringify(snapshot, null, 2), contentType: "application/json" });
    console.log("worker-generation", phase, JSON.stringify({ ...snapshot, deniedMapRequests }));
    return snapshot;
  };
  const expectRetainedMap = async (target: typeof page, phase: string) => {
    // Capture failure state as well as successful cache verification.
    try {
      await expect(target.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
    } finally {
      const snapshot = await attachWorkerState(target, phase);
      expect(snapshot.maps.find(map => map.name === "gc-basemaps-v2-" + mapManifest.sha256)?.entries).toContainEqual({
        path: mapPath, status: 200, size: mapManifest.size, hash: mapManifest.sha256,
      });
    }
  };
  try {
    await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    await page.goto(origin);
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await expectRetainedMap(page, "A-initial");
    denyMapNetwork = true;
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("button", { name: "Legg til oppgave" }).click();
    const sheet = page.getByRole("region", { name: "Valgt objekt" });
    await sheet.getByRole("textbox", { name: "Tittel" }).fill("Bevart ved oppdatering");
    await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
    await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Bevart ved oppdatering");
    generation = "B";
    // Observe an already-installing worker as well as updatefound. Reloading A
    // can schedule an automatic update before the explicit second observation.
    // Require a real terminal worker state; a rejected update() is not a pass.
    const update = async (acceptWaiting: boolean) => {
      try {
        return await page.evaluate(async ({acceptWaiting}) => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (!reg) throw new Error("missing registration");
          const prior = navigator.serviceWorker.controller;
          const seen = new Map<ServiceWorker, () => void>();
          let updateError = "";
          const result = await new Promise<string>((resolve, reject) => {
            let done = false;
            let timer: ReturnType<typeof setTimeout>;
            let poll: ReturnType<typeof setInterval>;
            function cleanup() {
              clearTimeout(timer); clearInterval(poll);
              reg!.removeEventListener("updatefound", observe);
              for (const [worker, listener] of seen) worker.removeEventListener("statechange", listener);
            }
            function finish(state: string) {
              if (done) return;
              done = true; cleanup(); resolve(state);
            }
            function observe() {
              if (done) return;
              const workers = [reg!.installing, acceptWaiting ? reg!.waiting : null];
              for (const worker of workers) {
                if (!worker || seen.has(worker)) continue;
                const settled = () => {
                  if (["redundant", "installed", "activated"].includes(worker.state)) finish(worker.state);
                };
                seen.set(worker, settled);
                worker.addEventListener("statechange", settled);
                settled();
                if (done) break;
              }
            }
            timer = setTimeout(() => {
              if (done) return;
              done = true;
              const evidence = { installing:reg.installing?.state, waiting:reg.waiting?.state,
                active:reg.active?.state, controller:navigator.serviceWorker.controller?.state,
                observed:[...seen.keys()].map(worker=>worker.state), updateError };
              cleanup(); reject(new Error("worker installation did not settle: " + JSON.stringify(evidence)));
            }, 20_000);
            poll = setInterval(observe, 100);
            reg.addEventListener("updatefound", observe);
            observe();
            if (!done) void reg.update().then(observe, error => {
              updateError = String(error); observe();
            });
          });
          return { result, sameController: prior === navigator.serviceWorker.controller, waiting: !!reg.waiting };
        }, {acceptWaiting});
      } catch (error) {
        console.log("worker-generation update failure", JSON.stringify({generation, missing, missingRequests, deniedMapRequests}));
        await attachWorkerState(page, "update-observation-failed").catch(() => undefined);
        throw error;
      }
    };
    expect(await update(false)).toMatchObject({ result: "redundant", sameController: true });
    expect(missingRequests).toBeGreaterThan(0);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(page.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();

    await expectRetainedMap(page, "A-after-failed-install");
    await context.setOffline(false);
    missing = false;
    expect(await update(true)).toMatchObject({ result: "installed", sameController: true });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    await expect(page.locator("[data-basemap]")).toContainText("oppdatering klar");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await expectRetainedMap(page, "A-waiting-B");
    await page.close();
    // A navigation that still gets A must release its controlled client again.
    // Repeated reloads of the same A client can prevent waiting B from activating.
    let next: typeof page | undefined;
    await expect(async () => {
      const probe = await context.newPage();
      try {
        await probe.goto(origin);
        await probe.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 5000 });
        await expect(probe.locator("html")).toHaveAttribute("data-gc-test-generation", "B", { timeout: 1000 });
        next = probe;
      } finally {
        if (next !== probe) await probe.close();
      }
    }).toPass({ timeout: 30_000, intervals: [100, 250, 500, 1000] });
    if (!next) throw new Error("generation B did not obtain a controlled client");
    const activePage: typeof page = next;
    // B must already have the verified retained map without an online repair.
    await expectRetainedMap(activePage, "B-before-offline");
    denyAllNetwork = true;
    await context.setOffline(true);
    await activePage.reload();
    await expect(activePage.locator("html")).toHaveAttribute("data-gc-test-generation", "B");
    await expectRetainedMap(activePage, "B-offline");
    await activePage.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(activePage.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();
    await activePage.close();
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(output, { recursive: true, force: true });
  }
});
