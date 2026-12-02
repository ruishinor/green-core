import { test, expect } from "@playwright/test";
import { createServer, request } from "node:http";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";

// Serve the actual emitted worker and application through an isolated loopback
// origin. B differs only in the synthetic HTML marker and precache manifest;
// no real deployment, new geographic dataset, or independently built B is implied.
test("failed shell update preserves A; complete B waits for A clients to close", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "This lifecycle exercise is scoped to Chromium");
  test.setTimeout(90_000);
  const dist = new URL("../apps/web/dist/", import.meta.url);
  const originalHtml = readFileSync(new URL("index.html", dist), "utf8");
  const swA = readFileSync(new URL("sw.js", dist), "utf8");
  const entry = swA.match(/\{[^{}]*(?:"url"|url)\s*:\s*["']\/?index\.html["'][^{}]*\}/)?.[0];
  if (!entry) throw new Error("Emitted worker has no index precache entry");
  const revision = entry.match(/(?:"revision"|revision)\s*:\s*["']([^"']+)["']/)?.[1];
  if (!revision) throw new Error("Emitted index entry has no revision");
  const swB = swA.replace(entry, entry.replace(revision, "gc-synthetic-shell-b") + ',{url:"synthetic-b-only.js",revision:"gc-synthetic-resource-b"}');
  let generation: "A" | "B" = "A", missing = true, missingRequests = 0;
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    const send = (status: number, type: string, body: string) => {
      res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    if (path === "/" || path === "/index.html") return send(200, "text/html",
      originalHtml.replace("</head>", '<meta name="gc-test-generation" content="' + generation + '"></head>'));
    if (path === "/sw.js") return send(200, "application/javascript", generation === "A" ? swA : swB);
    if (path === "/synthetic-b-only.js") {
      if (missing) { missingRequests++; return send(503, "text/plain", "synthetic interrupted publication"); }
      return send(200, "application/javascript", "/* synthetic generation B resource */");
    }
    // Reuse the already-running Vite preview for real assets and Range responses.
    const proxy = request(new URL(req.url ?? "/", "http://localhost:4173"),
      { method: req.method, headers: { ...req.headers, host: "localhost:4173" } },
      upstream => { res.writeHead(upstream.statusCode ?? 502, upstream.headers); upstream.pipe(res); });
    proxy.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(proxy);
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  try {
    await page.goto(origin);
    await expect(page.locator('meta[name="gc-test-generation"]')).toHaveAttribute("content", "A");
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
    await expect(page.locator('meta[name="gc-test-generation"]')).toHaveAttribute("content", "A");
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(page.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();

    await context.setOffline(false);
    missing = false;
    expect(await update()).toMatchObject({ result: "installed", sameController: true });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    await expect(page.locator("[data-basemap]")).toContainText("oppdatering klar");
    await page.reload();
    await expect(page.locator('meta[name="gc-test-generation"]')).toHaveAttribute("content", "A");
    await page.close();
    const next = await context.newPage();
    await next.goto(origin);
    await next.waitForFunction(() => !!navigator.serviceWorker.controller);
    await expect(async () => {
      await next.reload();
      await expect(next.locator('meta[name="gc-test-generation"]')).toHaveAttribute("content", "B", { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await context.setOffline(true);
    await next.reload();
    await expect(next.locator('meta[name="gc-test-generation"]')).toHaveAttribute("content", "B");
    await expect(next.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready");
    await next.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(next.getByRole("region", { name: "Plan" }).getByText("Bevart ved oppdatering")).toBeVisible();
    await next.close();
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
