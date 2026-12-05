import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("native IndexedDB upgrade retains a personal task, its pending operation and backup after offline restart", async ({ page, browser }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const editor = page.getByRole("region", { name: "Valgt element" });
  await editor.getByRole("textbox", { name: "Tittel" }).fill("Kontroller utstyr");
  await editor.getByRole("textbox", { name: "Notat" }).fill("Øvelse – æ, ø og å");
  await editor.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () =>
    (await (window as any).__gcWorkspace.db.items.toArray())[0]?.note
  )).toBe("Øvelse – æ, ø og å");
  const snapshot = await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    return { items: await db.items.toArray(), outbox: await db.outbox.toArray() };
  });
  expect(snapshot.items).toHaveLength(1);
  expect(snapshot.outbox).toHaveLength(1);
  expect(snapshot.items[0]).toMatchObject({ title: "Kontroller utstyr", note: "Øvelse – æ, ø og å", syncState: "pending" });

  const target = await browser.newContext();
  try {
    const p = await target.newPage();
    // A fresh same-origin document without the application or its worker.
    // sw-route-safe: this new context has no service worker until the app loads after unroute.
    await p.route("**/m1-migration-fixture", route => route.fulfill({
      contentType: "text/html", body: "<!doctype html><title>Synthetic legacy database</title>"
    }));
    await p.goto(new URL("/m1-migration-fixture", page.url()).href);
    // Dexie schema version 1 is native IndexedDB version 10. Reproduce the
    // released store/index definitions, not the current application's schema.
    // Retain workspaceId on the legacy outbox record (not yet indexed in v1);
    // the separate unknown-workspace legacy shape is not qualified here.
    await p.evaluate(async ({ items, outbox }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("green-core", 10);
        request.onerror = () => reject(request.error);
        request.onupgradeneeded = () => {
          const db = request.result;
          const itemStore = db.createObjectStore("items", { keyPath: "id" });
          itemStore.createIndex("workspaceId", "workspaceId");
          itemStore.createIndex("updatedAt", "updatedAt");
          const queue = db.createObjectStore("outbox", { keyPath: "opId" });
          queue.createIndex("createdAt", "createdAt");
          db.createObjectStore("meta", { keyPath: "key" });
          for (const { syncState, ...item } of items) itemStore.add(item);
          for (const op of outbox) queue.add(op);
        };
        request.onsuccess = () => { request.result.close(); resolve(); };
      });
    }, snapshot);
    await p.unroute("**/m1-migration-fixture");
    await p.goto(page.url());
    await p.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
    const read = () => p.evaluate(async () => {
      const db = (window as any).__gcWorkspace.db;
      return { version: db.verno, items: await db.items.toArray(), outbox: await db.outbox.toArray(), recovery: await db.recovery.count() };
    });
    expect(await read()).toEqual({ version: 5, ...snapshot, recovery: 0 });
    await p.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 20_000 });
    await expect(p.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
    await target.setOffline(true);
    await p.reload();
    await p.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
    expect(await read()).toEqual({ version: 5, ...snapshot, recovery: 0 });
    await p.getByRole("tab", { name: "Plan", exact: true }).click();
    await expect(p.getByRole("region", { name: "Plan" }).locator("[data-item-row]").filter({ hasText: /Kontroller utstyr/ })).toBeVisible();
    await p.getByRole("button", { name: "Arbeidsområde og filer", exact: true }).click();
    await p.getByRole("menuitem", { name: "Sikkerhetskopi av arbeidsområdet" }).click();
    const download = p.waitForEvent("download");
    await p.getByRole("button", { name: "Last ned sikkerhetskopi" }).click();
    const path = await (await download).path();
    expect(path).not.toBeNull();
    const archive = JSON.parse(await readFile(path!, "utf8"));
    expect(archive.format).toBe("green-core/personal-local@1");
    expect(archive.items).toEqual(snapshot.items);
    expect(archive.outbox).toEqual(snapshot.outbox);
  } finally { await target.close(); }
});
