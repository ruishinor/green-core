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

test("stop a multi-file import at a bad file, retry offline and filter the verified library", async ({page,context})=>{
  test.setTimeout(120_000);
  const calls:string[] = [];
  page.on("request",r=>{ if (r.url().startsWith("https:")) calls.push(r.url()); });
  await page.setViewportSize({width:320,height:760});
  await page.goto("/");
  const ready = () => page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await ready();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const panel = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = panel.locator(".ref-library");
  const rows = library.locator("li");
  const open = async () => {
    await page.getByRole("button",{name:"Kartlag",exact:true}).click();
    await library.locator(":scope > summary").click();
    await library.locator(".ref-import summary").click();
  };
  const input = library.locator("input[type=file]");
  const buffer = fixture().pack();
  const files = ["Bodø","Kárášjohka","Vest","Øst","Sør","Nord"].map(name=>({
    name:name+".gcparcel",mimeType:"application/octet-stream",buffer,
  }));
  await open();
  await input.setInputFiles([...files.slice(0,2),{...files[2],buffer:buffer.subarray(0,-10)},...files.slice(3)]);
  const error = library.getByRole("alert");
  await expect(error).toContainText("Fullført 2 / 6 · Vest.gcparcel");
  await expect(error).toContainText("skadet kartfil");
  await expect(error).toBeInViewport();
  await expect(rows).toHaveCount(2);
  await page.reload();
  await ready();
  await open();
  // Simulate an unavailable file after an existing entry. The panel can
  // close without aborting. Explicit cancellation releases the library
  // before the native file read resolves. A late result cannot commit.
  await page.evaluate(() => {
    const slice = File.prototype.slice;
    File.prototype.slice = function(...args) {
      const part = slice.apply(this,args);
      if (this.name === "Vest.gcparcel") {
        File.prototype.slice = slice;
        const read = part.arrayBuffer.bind(part);
        part.arrayBuffer = () => new Promise<ArrayBuffer>(resolve=>{
          (window as any).resumeAreaRead = () => resolve(read());
        });
      }
      return part;
    };
  });
  await input.setInputFiles([files[0],files[2],files[3]]);
  await page.waitForFunction(() => typeof (window as any).resumeAreaRead === "function");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ref-status")).toContainText("Leser kartfiler 1 / 3");
  await page.getByRole("button",{name:"Avbryt import",exact:true}).click();
  await expect(page.locator(".ref-status")).toContainText("Avbrutt.");
  await open();
  await expect(error).toContainText("Vest.gcparcel");
  await expect(input).toBeEnabled();
  await expect(rows).toHaveCount(2);
  await page.evaluate(() => (window as any).resumeAreaRead());
  await input.setInputFiles(files);
  await expect(library.locator('p[role="status"]')).toContainText("Fullført 6 / 6 · Fra før 2");
  await expect(rows).toHaveCount(6);
  const filter = library.getByLabel("Filtrer lagrede kart");
  await filter.fill("5001 eiendom 2026");
  await expect(rows).toHaveCount(6);
  await filter.fill("ukjent");
  await expect(rows).toHaveCount(0);
  await filter.fill("karasjohka");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Kárášjohka");
  await expect(rows).toContainText("Teiguttak 15.01.2026");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
  await rows.getByRole("button",{name:"Gå til"}).click();
  await expect(panel).toBeHidden();
  await expect(page.locator(".ref-status")).toContainText("5001");
  expect(calls).toEqual([]);
});
