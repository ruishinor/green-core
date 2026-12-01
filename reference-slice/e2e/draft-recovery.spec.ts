import { test, expect } from "@playwright/test";
test("failed uncommitted text is recoverable after reload", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.45;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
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
