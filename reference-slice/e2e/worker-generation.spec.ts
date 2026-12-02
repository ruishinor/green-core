import { test, expect } from "@playwright/test";
import { createServer, request } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve, sep, extname } from "node:path";
import { tmpdir } from "node:os";
import type { AddressInfo } from "node:net";

// Independently build B from the same source with a different test-only JS
// marker. Serve the real A and B emitted HTML, worker and hashed assets;
// fail one required B script request during install. The map fixture is unchanged.
test("failed shell update preserves A; complete B waits for A clients to close", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "This lifecycle exercise is scoped to Chromium");
  test.setTimeout(150_000);
  const dist = new URL("../apps/web/dist/", import.meta.url);
  const root = new URL("../", import.meta.url);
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
      const script = html.match(/<script\\b[^>]*\\bsrc=["']([^"']+\\.js)["']/i)?.[1];
      if (!script) throw new Error("Missing built application script");
      return new URL(script, "http://localhost").pathname;
    };
    missingPath = entry(htmlB);
    expect(missingPath).not.toBe(entry(originalHtml));
    expect(swB).not.toBe(swA);
    expect(swB).toContain(missingPath.replace(/^\\//, ""));
  } catch (error) {
    rmSync(output, { recursive: true, force: true });
    throw error;
  }
  let generation: "A" | "B" = "A", missing = true, missingRequests = 0;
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
  try {
    await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    await page.goto(origin);
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await page.getByRole("button", { name: "Legg til oppgave" }).click();
    const sheet = page.getByRole("region", { name: "Valgt objekt" });
    await sheet.getByRole("textbox", { name: "Tittel" }).fill("Bevart ved oppdatering");
    await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Bevart ved oppdatering");
    await sheet.getByRole("button", { name: "Lukk" }).click();
    generation = "B";
    // Track the actual installing worker through its terminal state.
    const update = () => page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) throw new Error("missing registration");
      const prior = navigator.serviceWorker.controller;
      const result = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("worker installation did not settle")), 20_000);
        const observe = () => {
          const worker = reg.installing;
          if (!worker) return;
          const settled = () => {
            if (worker.state === "redundant" || worker.state === "installed" || worker.state === "activated") {
              clearTimeout(timer);
              resolve(worker.state);
            }
          };
          worker.addEventListener("statechange", settled);
          settled();
        };
        reg.addEventListener("updatefound", observe, { once: true });
        void reg.update().catch(() => { /* failed install still emits its state */ });
      });
      return { result, sameController: prior === navigator.serviceWorker.controller, waiting: !!reg.waiting };
    });
    expect(await update()).toMatchObject({ result: "redundant", sameController: true });
    expect(missingRequests).toBeGreaterThan(0);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(page.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();

    await context.setOffline(false);
    missing = false;
    expect(await update()).toMatchObject({ result: "installed", sameController: true });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    await expect(page.locator("[data-basemap]")).toContainText("oppdatering klar");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-gc-test-generation", "A");
    await page.close();
    const next = await context.newPage();
    await next.goto(origin);
    await next.waitForFunction(() => !!navigator.serviceWorker.controller);
    await expect(async () => {
      await next.reload();
      await expect(next.locator("html")).toHaveAttribute("data-gc-test-generation", "B", { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await context.setOffline(true);
    await next.reload();
    await expect(next.locator("html")).toHaveAttribute("data-gc-test-generation", "B");
    await expect(next.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready");
    await next.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(next.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();
    await next.close();
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(output, { recursive: true, force: true });
  }
});
