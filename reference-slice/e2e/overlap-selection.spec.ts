import { test, expect } from "@playwright/test";

test("overlapping map items are explicitly selectable without changing their geometry", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const rows = () => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));
  const canvas = page.locator(".maplibregl-canvas");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * .45, y = box.y + box.height * .42;
  const tap = async () => { if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  const editor = page.getByRole("region", { name: "Valgt objekt" });
  for (const [name, title] of [["Punkt", "Møteplass"], ["Oppgave på kartet", "Sjekk adkomst"]]) {
    await page.getByRole("button", { name: "Legg til", exact: true }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
    await tap();
    await expect(editor).toBeVisible();
    await editor.getByRole("textbox", { name: "Tittel" }).fill(title);
    await expect.poll(async () => (await rows()).some((i: any) => i.title === title)).toBe(true);
    await editor.getByRole("button", { name: "Lukk", exact: true }).click();
  }
  const before = await rows();
  expect(before).toHaveLength(2);
  await expect.poll(() => page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    return new Set(m.queryRenderedFeatures({ layers: ["gc-point"] }).map((f: any) => f.id)).size;
  })).toBe(2);
  const chooser = page.getByRole("region", { name: "Velg kartobjekt" });
  const card = page.getByRole("region", { name: "Objektinformasjon" });
  await tap();
  await expect(chooser).toBeVisible();
  await expect(chooser.getByRole("button", { name: /Møteplass/ })).toBeVisible();
  await expect(chooser.getByRole("button", { name: /Sjekk adkomst/ })).toBeVisible();
  await chooser.getByRole("button", { name: /Møteplass/ }).click();
  await expect(card.getByText("Møteplass", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Lukk", exact: true }).click();
  await tap();
  await chooser.getByRole("button", { name: /Sjekk adkomst/ }).click();
  await expect(card.getByText("Sjekk adkomst", { exact: true })).toBeVisible();
  expect(await rows()).toEqual(before);
});
