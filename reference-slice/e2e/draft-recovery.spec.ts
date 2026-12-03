import { selectPlacedMarking } from "./select-placed-marking";
import { saveEditor } from "./editor-save";
import { test, expect } from "@playwright/test";

// D-01/D-02 (WP-B1): a failed Save keeps the form open with Retry, and the
// journalled draft survives a reload without being committed.
test("failed Save keeps the text, offers Retry and survives reload as a draft", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.45;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await selectPlacedMarking(page, "point", isMobile);
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Ulagret etter omstart");
  await page.evaluate(() => {
    const db = (window as any).__gc.db, original = db.transaction;
    db.transaction = function (...args: any[]) {
      if (args.some(a => Array.isArray(a) && a.some((t: any) => t?.name === "items"))) { db.transaction = original; return Promise.reject(new Error("synthetic write failure")); }
      return original.apply(this, args);
    };
  });
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet.locator("[data-form-status]")).toHaveText(/Ikke lagret\. Endringene dine er fortsatt her\./);
  await expect(page.locator("[data-gc-announcer=assertive]")).toHaveText("Ikke lagret. Endringene dine er fortsatt her.");
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("Ulagret etter omstart");
  expect(await page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.drafts.toArray()).length)).toBe(1);
  page.on("dialog", dialog => void dialog.accept());
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Liste" }).click();
  const row = page.getByRole("region", { name: "Liste" }).locator("[data-item-row]").filter({ hasText: /Punkt uten navn/ });
  await expect(page.getByRole("region", { name: "Liste" }).getByText("Ulagrede endringer").first()).toBeVisible();
  await row.click();
  await sheet.getByRole("button", { name: "Gjenopprett" }).click();
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("Ulagret etter omstart");
  await saveEditor(page);
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Ulagret etter omstart");
  expect(await page.evaluate(async () => (await (window as any).__gc.db.drafts.toArray()).length)).toBe(0);
});

// WP-B3: per-field drafts from the earlier journal are moved into the new
// recovery offer once, and unreadable entries are left untouched.
test("earlier per-field drafts are offered once and damaged entries are kept", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  await saveEditor(page);
  const keys = await page.evaluate(async () => {
    const [item] = await (window as any).__gc.db.items.toArray();
    const prefix = "gc-draft-v1:" + item.workspaceId + ":" + item.id + ":note:";
    const broken = prefix + "broken", valid = prefix + "other-tab";
    localStorage.setItem(broken, "{");
    localStorage.setItem(valid, JSON.stringify({ value: "Første utkast", revision: "one" }));
    return { broken, valid };
  });
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("region", { name: "Plan" }).locator("[data-item-row]").filter({ hasText: /Oppgave uten navn/ }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet.getByRole("group", { name: "Ulagrede endringer" })).toBeVisible();
  // Offered, not applied, and not committed.
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("");
  expect(await page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("");
  await sheet.getByRole("button", { name: "Gjenopprett" }).click();
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("Første utkast");
  await saveEditor(page);
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Første utkast");
  expect(await page.evaluate(({ broken, valid }) => [localStorage.getItem(broken), localStorage.getItem(valid)], keys)).toEqual(["{", null]);
});

// Rule 7: an unsaved change made in another tab is offered, never applied.
test("unsaved changes from another tab are offered without being applied", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Felles");
  await saveEditor(page);
  const second = await page.context().newPage();
  try {
    await second.goto(page.url());
    await second.waitForFunction(() => (window as any).__gc?.ready === true);
    await second.getByRole("button", { name: "Plan", exact: true }).click();
    await second.getByRole("region", { name: "Plan" }).locator("[data-item-row]").filter({ hasText: "Felles" }).click();
    await second.getByRole("region", { name: "Valgt objekt" }).getByRole("textbox", { name: "Notat" }).fill("Utkast fra en annen fane");
    await expect.poll(() => second.evaluate(async () => (await (window as any).__gc.db.drafts.toArray()).length)).toBe(1);
    await page.getByRole("region", { name: "Plan" }).locator("[data-item-row]").filter({ hasText: "Felles" }).click();
    await expect(sheet.getByText(/Det finnes ulagrede endringer fra .* i en annen fane/)).toBeVisible();
    await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("");
    expect(await page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("");
  } finally { await second.close(); }
});
