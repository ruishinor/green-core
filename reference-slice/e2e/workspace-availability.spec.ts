import { test, expect } from "@playwright/test";

test("committed local tasks remain editable when map initialization is unavailable", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Oppgave uten kart");
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Oppgave uten kart");
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: any[]) {
      if (kind.startsWith("webgl") || kind === "experimental-webgl") return null;
      return Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.reload();
  await expect(page.getByRole("region", { name: "Kart" }).getByRole("alert")).toContainText("Kartet er ikke tilgjengelig");
  await expect(page.getByRole("button", { name: "Legg til", exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("region", { name: "Plan" }).locator("[data-item-row]").filter({ hasText: /Oppgave uten kart/ }).click();
  await sheet.getByRole("radiogroup", { name: "Oppgavestatus" }).getByText("Gjort", { exact: true }).click();
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("tab", { name: "Oversikt", exact: true }).click();
  await expect(page.getByRole("region", { name: "Oversikt" }).getByText("Gjort", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Liste", exact: true }).click();
  await page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Oppgave uten kart/ }).click();
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("region", { name: "Liste" })).toBeVisible();
});

test("cache storage denial becomes a disclosed basemap failure", async ({ page }) => {
  await page.addInitScript(() => {
    const original = CacheStorage.prototype.open;
    CacheStorage.prototype.open = function (name: string) {
      if (name.startsWith("gc-basemaps-v2-")) return Promise.reject(new DOMException("synthetic denial", "SecurityError"));
      return original.call(this, name);
    };
  });
  await page.goto("/");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "failed");
  await page.getByRole("button", { name: "Lagringsstatus" }).click();
  await expect(page.getByText("Frakoblet kart ble ikke lastet ned", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Prøv igjen" })).toBeEnabled();
});

test("corrupt offline basemap is not reported ready and can be repaired", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  await page.evaluate(async () => {
    const names = (await caches.keys()).filter(name => name.startsWith("gc-basemaps-v2-"));
    if (names.length !== 1) throw new Error("expected one current map cache");
    const cache = await caches.open(names[0]);
    const url = location.origin + "/basemap/lillestrom.pmtiles";
    const existing = await cache.match(url);
    if (!existing) throw new Error("expected cached map");
    const bytes = new Uint8Array(await existing.arrayBuffer());
    // Same byte length, different content: a length-only check must not pass.
    bytes[bytes.length - 1] ^= 1;
    await cache.put(url, new Response(bytes, { status: 200 }));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "failed");
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await expect(page.getByRole("region", { name: "Plan" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Lagringsstatus" }).click();
  await page.getByRole("button", { name: "Prøv igjen" }).click();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
});

test("missing current generation retains older map and permits safe repair", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  const previous = "gc-basemaps-v2-" + "0".repeat(64);
  await page.evaluate(async previous => {
    const names = (await caches.keys()).filter(n => n.startsWith("gc-basemaps-v2-"));
    if (names.length !== 1) throw new Error("expected one current map cache");
    const current = await caches.open(names[0]);
    const url = location.origin + "/basemap/lillestrom.pmtiles";
    const existing = await current.match(url);
    if (!existing) throw new Error("expected cached map");
    await (await caches.open(previous)).put(url, existing);
    await current.delete(url);
  }, previous);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "failed");
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await expect(page.getByRole("region", { name: "Plan" })).toBeVisible();
  expect(await page.evaluate(async previous => !!(await (await caches.open(previous)).match(location.origin + "/basemap/lillestrom.pmtiles")), previous)).toBe(true);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Lagringsstatus" }).click();
  await page.getByRole("button", { name: "Prøv igjen" }).click();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
  expect(await page.evaluate(async previous => !!(await (await caches.open(previous)).match(location.origin + "/basemap/lillestrom.pmtiles")), previous)).toBe(true);
});
