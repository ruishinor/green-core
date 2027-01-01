import { expect, test } from "@playwright/test";
import { fixture } from "../tests/municipal-fixture";
import { axeViolations, horizontalOverflow } from "./a11y/structure";

// Synthetic file, real service worker and local storage. The live provider
// checks and persistent browser restart use separate, private data.
test("import a parcel file without network, reject truncation, reload and inspect without creating a marking", async ({page, context}) => {
  const requests: string[] = [];
  page.on("request", r => { if (r.url().startsWith("https:")) requests.push(r.url()); });
  await page.setViewportSize({width:320,height:760});
  await page.goto("/");
  const ready = () => page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await ready();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const sheet = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = sheet.locator(".ref-library");
  const open = async () => {
    await page.getByRole("button",{name:"Kartlag",exact:true}).click();
    await library.locator(":scope > summary").click();
  };
  await open();
  await library.locator(".ref-import summary").click();
  const file = {name:"Utsnitt.gcparcel",mimeType:"application/octet-stream",buffer:fixture().pack()};
  const input = library.locator("input[type=file]");
  await input.setInputFiles(file);
  await expect(library.getByRole("status")).toContainText("Lagt til · Utsnitt");
  await expect(library.locator("li")).toContainText("5001");
  await input.setInputFiles({...file,buffer:file.buffer.subarray(0,-20)});
  await expect(sheet.getByRole("alert")).toContainText("skadet kartfil");
  await expect(sheet.getByRole("alert")).toBeInViewport();
  await expect(library.locator("li")).toHaveCount(1);
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);

  await page.reload();
  await ready();
  await open();
  await library.getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  const drawn = (id: string) => page.evaluate(id => {
    const m = (window as any).__gc.core.map;
    return m.getLayer(id) ? m.queryRenderedFeatures({ layers:[id] }).map((f: any) => f.properties) : [];
  },id);
  await expect.poll(() => drawn("gc-ref-50-addresses-houses")).toContainEqual(expect.objectContaining({house:"19B"}));
  expect(await drawn("gc-ref-40-parcels-buildings")).toHaveLength(0);
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  await sheet.getByRole("button",{name:"Eiendom i kartmidten"}).click();
  await expect(page.locator(".ref-card")).toContainText("99/9");
  await page.getByRole("button",{name:"Lukk eiendomsinfo"}).click();
  await page.evaluate(() => { (window as any).__gc.core.map.jumpTo({zoom:18}); });
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  await sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"}).check();
  await page.keyboard.press("Escape");
  await expect.poll(() => drawn("gc-ref-40-parcels-buildings")).toContainEqual(expect.objectContaining({number:"888888"}));
  await context.setOffline(false);
  await open();
  await expect(library.locator("form")).toBeVisible();
  await context.setOffline(true);
  await expect(library.locator("form")).toHaveCount(0);
  await expect(sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"})).toBeChecked();
  await page.keyboard.press("Escape");
  await expect.poll(() => drawn("gc-ref-40-parcels-buildings")).toContainEqual(expect.objectContaining({number:"888888"}));
  expect(await drawn("gc-ref-50-addresses-houses")).toHaveLength(0);
  expect(await page.evaluate(() => (window as any).__gc.db.items.count())).toBe(0);
  expect(requests).toHaveLength(0);
});
