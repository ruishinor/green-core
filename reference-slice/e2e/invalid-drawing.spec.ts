import { test, expect } from "@playwright/test";

test("a rejected crossing area stays editable and commits once after correction", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Område" }).click();
  const drawing = page.getByRole("region", { name: "Tegning" });
  const tap = async (fx: number, fy: number) => {
    const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
    const x = box.x + box.width * fx, y = box.y + box.height * fy;
    if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  };
  const count = (n: number) => drawing.getByText(n + " punkter", { exact: true });
  await tap(0.35, 0.42);
  await expect(drawing.getByText("1 punkt", { exact: true })).toBeVisible();
  await tap(0.65, 0.65);
  await expect(count(2)).toBeVisible();
  await tap(0.65, 0.42);
  await expect(count(3)).toBeVisible();
  await tap(0.35, 0.65);
  // The library may reject at commit or at Finish; in either case feedback
  // must be visible and no record may be committed before correction.
  await expect(drawing.getByText(/^[34] punkter$/)).toBeVisible();
  if (await count(4).isVisible()) await drawing.getByRole("button", { name: "Ferdig" }).click();
  await expect(drawing.getByRole("alert")).toContainText("kan ikke krysse seg selv");
  const records = () => page.evaluate(async () => (window as any).__gc.db.items.count());
  expect(await records()).toBe(0);
  await drawing.getByRole("button", { name: "Angre punkt" }).click();
  await expect(drawing.getByRole("alert")).toHaveCount(0);
  await expect(drawing.getByText(/^[23] punkter$/)).toBeVisible();
  if (await count(2).isVisible()) {
    await tap(0.65, 0.42);
    await expect(count(3)).toBeVisible();
  }
  await drawing.getByRole("button", { name: "Ferdig" }).click();
  await expect(page.getByRole("region", { name: "Valgt objekt" })).toBeVisible();
  await expect.poll(records).toBe(1);
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  expect(await records()).toBe(1);
});
