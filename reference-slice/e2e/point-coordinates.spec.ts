import { test, expect } from "@playwright/test";

test("coordinate-only creation and correction without map input, cancellation and reload", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("button", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  const read = () => page.evaluate(async () => ({
    items: await (window as any).__gcWorkspace.db.items.toArray(),
    outbox: await (window as any).__gcWorkspace.db.outbox.toArray(),
  }));
  const create = async () => {
    const summary=list.locator("details.coordinate-create:not([open]) > summary");
    if(await summary.count()) await summary.click();
    await list.getByRole("button", { name: "Legg til punkt med koordinater" }).click();
  };
  const form = page.getByRole("dialog", { name: "Legg til punkt med koordinater" });
  const fill = async (dialog: typeof form, lat: string, lon: string) => {
    await dialog.getByRole("textbox", { name: "Breddegrad (WGS84)" }).fill(lat);
    await dialog.getByRole("textbox", { name: "Lengdegrad (WGS84)" }).fill(lon);
  };
  await create();
  await fill(form, "91", "11");
  await form.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  expect((await read()).items).toHaveLength(0);
  await form.getByRole("button", { name: "Avbryt" }).click();
  await create();
  await fill(form, "59,95", "11.05");
  await form.getByRole("button", { name: "Lagre", exact: true }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  const before = await read();
  expect(before.items).toHaveLength(1);
  expect(before.items[0].geometry).toEqual({ type: "Point", coordinates: [11.05, 59.95] });
  const edit = () => sheet.getByRole("button", { name: "Endre punktets koordinater" }).click();
  const correction = page.getByRole("dialog", { name: "Endre punktets koordinater" });
  await edit();
  await fill(correction, "60", "12");
  await correction.getByRole("button", { name: "Avbryt" }).click();
  expect(await read()).toEqual(before);
  await edit();
  await fill(correction, "60", "12");
  await correction.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(correction).toHaveCount(0);
  const after = await read();
  expect(after.items[0]).toMatchObject({ id: before.items[0].id, geometry: { type: "Point", coordinates: [12, 60] } });
  expect(after.outbox).toHaveLength(1);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  expect(await read()).toEqual(after);
});
