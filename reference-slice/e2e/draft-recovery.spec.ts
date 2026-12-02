import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";
test("failed uncommitted text is recoverable after reload", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.45;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await selectPlacedMarking(page, "point", isMobile);
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  await page.evaluate(() => {
    const db = (window as any).__gc.db;
    db.transaction = () => Promise.reject(new Error("synthetic write failure"));
  });
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Ulagret etter omstart");
  await expect(sheet.getByRole("alert")).toContainText("Kunne ikke lagre");
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Liste" }).click();
  await page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Punkt uten navn/ }).click();
  await sheet.getByText("Tidligere utkast: Notat", { exact: true }).click();
  await expect(sheet.getByText("Ulagret etter omstart", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Bruk og lagre utkast" }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Ulagret etter omstart");
  await expect(sheet.getByText("Tidligere utkast: Notat", { exact: true })).toHaveCount(0);
});

test("a damaged draft does not hide valid recovery or a newer revision of it", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  const keys = await page.evaluate(async () => {
    const [item] = await (window as any).__gc.db.items.toArray();
    const prefix = "gc-draft-v1:" + item.workspaceId + ":" + item.id + ":note:";
    const broken = prefix + "broken", valid = prefix + "other-tab";
    localStorage.setItem(broken, "{");
    localStorage.setItem(valid, JSON.stringify({ value: "Første utkast", revision: "one" }));
    return { broken, valid };
  });
  await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  await page.getByRole("region", { name: "Plan" }).getByRole("button", { name: /Oppgave uten navn/ }).click();
  await expect(sheet.getByText("Noen tidligere utkast kunne ikke leses. De er ikke slettet.")).toBeVisible();
  await sheet.getByText("Tidligere utkast: Notat", { exact: true }).click();
  await expect(sheet.getByText("Første utkast", { exact: true })).toBeVisible();
  // Change the original record during the actual IndexedDB save. This
  // simulates a newer revision from another tab before acknowledgement.
  await page.evaluate(({ valid }) => {
    const db = (window as any).__gc.db;
    const original = db.transaction;
    db.transaction = function (...args: any[]) {
      db.transaction = original;
      localStorage.setItem(valid, JSON.stringify({ value: "Nyere utkast", revision: "two" }));
      return original.apply(this, args);
    };
  }, keys);
  await sheet.getByRole("button", { name: "Bruk og lagre utkast" }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Første utkast");
  await expect(sheet.getByText("Nyere utkast", { exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Bruk og lagre utkast" }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Nyere utkast");
  await expect(sheet.getByText("Tidligere utkast: Notat", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(({ broken, valid }) => [localStorage.getItem(broken), localStorage.getItem(valid)], keys)).toEqual(["{", null]);
});

test("an open editor discovers changed and removed drafts from another tab without applying them", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  const note = sheet.getByRole("textbox", { name: "Notat" });
  await expect(note).toHaveValue("");
  const key = await page.evaluate(async () => {
    const [item] = await (window as any).__gc.db.items.toArray();
    return "gc-draft-v1:" + item.workspaceId + ":" + item.id + ":note:other-tab";
  });
  const second = await page.context().newPage();
  try {
    await second.goto(page.url());
    const write = (value: string, revision: string) => second.evaluate(({ key, value, revision }) => {
      localStorage.setItem(key, JSON.stringify({ value, revision }));
    }, { key, value, revision });
    await write("Utkast fra en annen fane", "one");
    const summary = sheet.getByText("Tidligere utkast: Notat", { exact: true });
    await summary.click();
    await expect(sheet.getByText("Utkast fra en annen fane", { exact: true })).toBeVisible();
    await write("Endret i den andre fanen", "two");
    await expect(sheet.getByText("Endret i den andre fanen", { exact: true })).toBeVisible();
    await expect(sheet.getByText("Utkast fra en annen fane", { exact: true })).toHaveCount(0);
    await expect(note).toHaveValue("");
    await second.evaluate(key => localStorage.removeItem(key), key);
    await expect(summary).toHaveCount(0);
    await expect(note).toHaveValue("");
    expect(await page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("");
  } finally { await second.close(); }
});
