import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";

test("task, delete and undo acknowledge committed writes and allow retry after rejection", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  const plan = page.getByRole("region", { name: "Plan" });
  const add = plan.getByRole("button", { name: "Legg til oppgave" });
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  const error = page.locator(".toast").filter({ hasText: "Endringen kunne ikke lagres. Prøv igjen." });
  const failNextWrite = () => page.evaluate(() => {
    const db = (window as any).__gc.db;
    const original = db.transaction;
    db.transaction = function () {
      db.transaction = original;
      return Promise.reject(new Error("synthetic mutation failure"));
    };
  });
  const counts = () => page.evaluate(async () => {
    const db = (window as any).__gc.db;
    return { items: (await db.items.toArray()).map((i: any) => ({ id: i.id, deleted: i.deleted })),
      ops: (await db.outbox.toArray()).map((o: any) => o.op.type).sort() };
  });
  // Add opens an empty form and writes nothing (D-01).
  await add.click();
  await expect(sheet).toBeVisible();
  expect(await counts()).toEqual({ items: [], ops: [] });
  await failNextWrite();
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet.locator("[data-form-status]")).toContainText("Ikke lagret.");
  expect(await counts()).toEqual({ items: [], ops: [] });

  // The old task path committed create, then called liveItems and reported a false failure.
  await page.evaluate(() => {
    const db = (window as any).__gc.db;
    const original = db.items.where;
    db.items.where = () => { throw new Error("synthetic subsequent read failure"); };
    (window as any).__gc.restoreWhere = () => { db.items.where = original; };
  });
  await sheet.locator("[data-form-status]").getByRole("button", { name: "Prøv igjen" }).click();
  await expect(sheet).toHaveCount(0);
  await page.evaluate(() => (window as any).__gc.restoreWhere());
  await expect(error).toHaveCount(0);
  const created = await counts();
  expect(created.items).toHaveLength(1);
  expect(created.ops).toEqual(["create"]);
  await plan.locator("[data-item-row]").filter({ hasText: /Oppgave uten navn/ }).click();
  await expect(sheet).toBeVisible();
  const id = created.items[0].id;

  await failNextWrite();
  await sheet.getByRole("button", { name: "Slett", exact: true }).click();
  await expect(error).toBeVisible();
  await expect(sheet).toBeVisible();
  expect(await counts()).toEqual(created);
  await page.locator(".toast").getByRole("button", { name: "Lukk" }).click();
  // Keep the one-second shortcut available while inspecting the transaction
  // and injecting an undo failure. The real expiry has its own browser test.
  const time = Date.now();
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 10_000);
  await sheet.getByRole("button", { name: "Slett", exact: true }).press("Enter");
  await expect(sheet).toHaveCount(0);
  const toast = page.locator(".toast");
  await expect(toast).toContainText("er slettet");
  expect(await counts()).toEqual({ items: [{ id, deleted: true }], ops: ["create", "delete"] });

  await failNextWrite();
  await toast.getByRole("button", { name: "Angre", exact: true }).press("Enter");
  await expect(error).toBeVisible();
  await expect(toast.getByRole("button", { name: "Angre", exact: true })).toBeVisible();
  expect(await counts()).toEqual({ items: [{ id, deleted: true }], ops: ["create", "delete"] });
  await toast.getByRole("button", { name: "Angre", exact: true }).press("Enter");
  await page.clock.resume();
  await expect(toast).toHaveCount(0);
  await expect(plan.locator("[data-item-row]").filter({ hasText: /Oppgave uten navn/ })).toBeVisible();
  expect(await counts()).toEqual(created);
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  expect(await counts()).toEqual(created);
});

test("style preference failure does not misreport a saved item style", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt", exact: true }).click();
  const canvas = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = canvas.x + canvas.width * .45, y = canvas.y + canvas.height * .4;
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await selectPlacedMarking(page, "point", isMobile);
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  await page.evaluate(() => {
    const db = (window as any).__gc.db;
    const original = db.meta.put;
    db.meta.put = function () {
      db.meta.put = original;
      return Promise.reject(new Error("synthetic preference failure"));
    };
  });
  await sheet.locator("label").filter({ has: page.getByRole("radio", { name: "Blå" }) }).click();
  await expect(page.getByText("Fargen eller gjennomsiktigheten er lagret på objektet, men ikke som standardvalg.")).toBeVisible();
  await expect(sheet.getByRole("radio", { name: "Blå" })).toBeChecked();
  const stored = await page.evaluate(async () => {
    const db = (window as any).__gc.db;
    const [item] = await db.items.toArray(), [out] = await db.outbox.toArray();
    return { item: item.style.fill, op: out.op.fields.style.fill };
  });
  expect(stored).toEqual({ item: "#1971c2", op: "#1971c2" });
});
