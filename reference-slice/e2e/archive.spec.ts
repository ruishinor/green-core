import { chooseFromAddMenu } from "./open-add-menu";
import { closeCardIfOpen } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("personal archive interface restores into fresh browser and refuses overwrite", async ({ page, browser, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await chooseFromAddMenu(page, "Punkt");
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.45;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await selectPlacedMarking(page, "point", isMobile);
  await page.getByRole("textbox", { name: "Tittel" }).fill("Arkivprøve");
  await page.getByRole("region", { name: "Valgt element" }).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Arkivprøve");
  await closeCardIfOpen(page);
  async function open(p: typeof page) {
    await p.getByRole("button", { name: "Arbeidsområde og filer" }).click();
    await p.getByRole("menuitem", { name: "Sikkerhetskopi av arbeidsområdet" }).click();
  }
  await open(page);
  await expect(page.locator("#archive-file-notice")).toBeInViewport({ratio: 1});
  await expect(page.getByRole("button", { name: "Last ned sikkerhetskopi" })).toHaveAccessibleDescription(/ukryptert.*slettede elementer/);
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
    // A file that is not a backup is refused with its own reason, and nothing is written.
    await input.setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from('{"title":"Ikke en sikkerhetskopi"}') });
    await p.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
    await expect(p.getByRole("alert")).toHaveText("Filen er ikke en sikkerhetskopi fra Green Core, eller den er skadet. Ingenting er endret.");
    expect(await p.evaluate(() => (window as any).__gc.db.items.count())).toBe(0);
    await input.setInputFiles({ name: "workspace.json", mimeType: "application/json", buffer: data });
    await p.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
    await expect(p.getByText("Arbeidsområdet er gjenopprettet.", { exact: true })).toBeVisible();
    await expect(input).toHaveValue("");
    await expect(p.getByRole("button", { name: "Gjenopprett fra valgt fil" })).toBeDisabled();
    await expect.poll(() => p.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.id)).toBe(archive.items[0].id);
    await input.setInputFiles({ name: "workspace.json", mimeType: "application/json", buffer: data });
    await p.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
    await expect(p.getByRole("alert")).toHaveText("Sikkerhetskopien ble ikke lagt inn fordi dette arbeidsområdet allerede har innhold. Ingenting er endret. Gjenopprett i en nettleser eller på en enhet der Green Core ikke er brukt før.");
    await expect(input).not.toHaveValue("");
    await expect(p.getByRole("button", { name: "Gjenopprett fra valgt fil" })).toBeEnabled();
    expect(await p.evaluate(() => (window as any).__gc.db.items.count())).toBe(1);
  } finally { await other.close(); }
});
