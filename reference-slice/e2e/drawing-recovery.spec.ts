import { test, expect } from "@playwright/test";

test("failed geometry creation retains the completed drawing for one retry or explicit discard", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  const canvas = page.locator(".maplibregl-canvas");
  const tap = async (fx: number, fy: number) => {
    const box = (await canvas.boundingBox())!;
    if (isMobile) await page.touchscreen.tap(box.x + box.width * fx, box.y + box.height * fy);
    else await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  };
  const failNextWrite = () => page.evaluate(() => {
    const db = (window as any).__gc.db;
    const original = db.transaction;
    db.transaction = function () {
      db.transaction = original;
      return Promise.reject(new Error("synthetic create failure"));
    };
  });
  const counts = () => page.evaluate(async () => {
    const db = (window as any).__gc.db;
    return { items: await db.items.count(), outbox: await db.outbox.count() };
  });
  const start = async (name: string) => {
    await page.getByRole("button", { name: "Legg til" }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  const pending = page.getByRole("region", { name: "Ulagret tegning" });
  await start("Område");
  await tap(0.35, 0.40);
  await tap(0.65, 0.40);
  await tap(0.50, 0.65);
  await expect(page.getByText(/3 punkter/)).toBeVisible();
  await failNextWrite();
  await page.getByRole("button", { name: "Ferdig", exact: true }).click();
  await expect(pending.getByRole("alert")).toContainText("Tegningen ble ikke lagret");
  expect(await counts()).toEqual({ items: 0, outbox: 0 });
  await expect(page.getByRole("button", { name: "Plan", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Legg til", exact: true })).toHaveCount(0);
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await expect(pending.getByRole("alert")).toContainText("Tegningen ble ikke lagret");
  expect(await counts()).toEqual({ items: 0, outbox: 0 });
  await pending.getByRole("button", { name: "Prøv igjen" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  await expect(pending).toHaveCount(0);
  expect(await counts()).toEqual({ items: 1, outbox: 1 });
  const item = await page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]);
  expect(item.geometry.type).toBe("Polygon");
  expect(item.geometry.coordinates[0]).toHaveLength(4);
  await sheet.getByRole("button", { name: "Lukk" }).click();

  await start("Punkt");
  await failNextWrite();
  await tap(0.45, 0.45);
  await expect(pending.getByRole("alert")).toBeVisible();
  await pending.getByRole("button", { name: "Forkast tegning" }).click();
  await expect(pending).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Plan", exact: true })).toBeEnabled();
  expect(await counts()).toEqual({ items: 1, outbox: 1 });
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  expect(await counts()).toEqual({ items: 1, outbox: 1 });
});
