import { closeCardIfOpen } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("personal archive interface restores into fresh browser and refuses overwrite", async ({ page, browser, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.45;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await selectPlacedMarking(page, "point", isMobile);
  await page.getByRole("textbox", { name: "Tittel" }).fill("Arkivprøve");
  await page.getByRole("region", { name: "Valgt objekt" }).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Arkivprøve");
  await closeCardIfOpen(page);
  async function open(p: typeof page) {
    await p.getByRole("button", { name: "Arbeidsområde og filer" }).click();
    await p.getByRole("menuitem", { name: "Sikkerhetskopi av arbeidsområdet" }).click();
  }
  await open(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Last ned sikkerhetskopi" }).click();
  const data = readFileSync((await (await download).path())!);
  const archive = JSON.parse(data.toString("utf8"));
  expect(archive.items[0].title).toBe("Arkivprøve");
  const other = await browser.newContext();
  try {
    const p = await other.newPage();
    await p.goto(page.url());
    await p.waitForFunction(() => (window as any).__gc?.ready === true);
    await open(p);
    const input = p.locator('input[type="file"]');
    await input.setInputFiles({ name: "workspace.json", mimeType: "application/json", buffer: data });
    await p.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
    await expect(p.getByText("Arbeidsområdet er gjenopprettet.", { exact: true })).toBeVisible();
    await expect(input).toHaveValue("");
    await expect(p.getByRole("button", { name: "Gjenopprett fra valgt fil" })).toBeDisabled();
    await expect.poll(() => p.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.id)).toBe(archive.items[0].id);
    await input.setInputFiles({ name: "workspace.json", mimeType: "application/json", buffer: data });
    await p.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
    await expect(p.getByRole("alert")).toContainText("Handlingen kunne ikke fullføres");
    await expect(input).not.toHaveValue("");
    await expect(p.getByRole("button", { name: "Gjenopprett fra valgt fil" })).toBeEnabled();
    expect(await p.evaluate(() => (window as any).__gc.db.items.count())).toBe(1);
  } finally { await other.close(); }
});
