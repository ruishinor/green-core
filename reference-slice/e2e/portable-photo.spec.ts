import { expect, test } from "@playwright/test";
import { fixture } from "../tests/municipal-fixture";
import { photoPack } from "../tests/orthophoto-fixture";
import { horizontalOverflow } from "./a11y/structure";

// Real decoder, service worker and IndexedDB. The pixels and coordinates in
// these fixtures are synthetic. They demonstrate interaction, not alignment.
test("compare local photographs offline and add modern house numbers only when requested", async ({page,context}) => {
  test.setTimeout(120_000);
  const remote: string[] = [];
  page.on("request", r=>{ if (r.url().startsWith("https:")) remote.push(r.url()); });
  await page.setViewportSize({width:320,height:760});
  await page.goto("/");
  const ready = () => page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await ready();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const sheet = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = sheet.locator(".ref-library");
  const layers = page.getByRole("button",{name:"Kartlag",exact:true});
  const open = async () => {
    await layers.click();
    if (!(await library.evaluate((d: HTMLDetailsElement) => d.open))) await library.locator(":scope > summary").click();
  };
  await open();
  await library.locator(".ref-import summary").click();
  const add = (name: string, buffer: Buffer) => library.locator("input[type=file]").setInputFiles({
    name, mimeType:"application/octet-stream", buffer,
  });
  await add("Avbrutt.gcimage",photoPack().subarray(0,-10));
  await expect(sheet.getByRole("alert")).toContainText("skadet kartfil");
  await expect(library.locator("li")).toHaveCount(0);
  // Drop connectivity between the file read and validation. Only network
  // downloads need that connection. Keep using the real bytes and decoder.
  await context.setOffline(false);
  // The two disclosures are exclusive. Reconnecting must leave the file picker open.
  await expect(library.locator(".ref-download > summary")).toBeVisible();
  await expect(library.locator(".ref-import input[type=file]")).toBeAttached();
  await page.evaluate(() => {
    const slice = File.prototype.slice;
    File.prototype.slice = function(...args) {
      const blob = slice.apply(this,args);
      if (this.name === "Før.gcimage") {
        File.prototype.slice = slice;
        const read = blob.arrayBuffer.bind(blob);
        blob.arrayBuffer = () => new Promise<ArrayBuffer>(resolve => {
          (window as any).resumeLocalRead = () => resolve(read());
        });
      }
      return blob;
    };
  });
  await add("Før.gcimage",photoPack());
  await page.waitForFunction(() => !!(window as any).resumeLocalRead);
  await context.setOffline(true);
  await expect(library.locator("form")).toHaveCount(0);
  await page.evaluate(() => (window as any).resumeLocalRead());
  await expect(library.locator("li")).toContainText("29.02.2004",{timeout:15_000});
  await add("Etter.gcimage",photoPack({captured:"2008"}));
  await expect(library.locator("li")).toHaveCount(2,{timeout:15_000});
  await add("Eiendom.gcparcel",fixture().pack());
  await expect(library.locator("li")).toHaveCount(3,{timeout:15_000});

  await page.reload();
  await ready();
  const go = async (name: string) => {
    await open();
    await library.locator("li").filter({hasText:name}).getByRole("button",{name:"Gå til"}).click();
    await expect(sheet).toBeHidden({timeout:15_000});
  };
  await go("Eiendom");
  await go("Etter");
  const state = () => page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    return {center:m.getCenter().toArray(),zoom:m.getZoom(),numbers:!!m.getLayer("gc-ref-50-addresses-houses")};
  });
  await page.waitForFunction(() => {
    const m = (window as any).__gc.core.map;
    return m.getSource("gc-ref-10-image") && m.isSourceLoaded("gc-ref-10-image");
  });
  const before = await state();
  expect(before.numbers).toBe(false);
  await expect(page.locator(".footer-map-credit")).toContainText("Testfly");
  await layers.click();
  await sheet.getByRole("checkbox",{name:"Veier og husnummer fra eiendomskartet"}).check();
  await page.keyboard.press("Escape");
  await expect.poll(state).toMatchObject({numbers:true});
  const select = page.getByRole("combobox",{name:"Sammenlign utsnitt"});
  await expect(select.locator("option")).toHaveText(["Flyfoto · 29.02.2004 · Før","Flyfoto · 2008 · Etter"]);
  await expect(select.locator("option:checked")).toContainText("2008");
  await select.selectOption({label:"Flyfoto · 29.02.2004 · Før"});
  await expect(select.locator("option:checked")).toContainText("29.02.2004");
  await expect.poll(state).toEqual(before);
  // The 320 m crop ends at about 10.3232. A 320 px screen at z16
  // still shows its eastern edge when the centre is 180 m east.
  const pan = (lon: number) => page.evaluate(x => {
    (window as any).__gc.core.map.jumpTo({center:[x,63.35]});
  },lon);
  await pan(10.3236);
  await expect(page.locator(".ref-status")).toContainText("Utenfor lagret bilde");
  expect((await state()).numbers).toBe(false);
  await pan(10.328);
  await expect.poll(state).toMatchObject({numbers:true});
  await pan(10.3236);
  await expect.poll(state).toMatchObject({numbers:false});
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await page.evaluate(() => (window as any).__gc.db.items.count())).toBe(0);
  expect(remote).toEqual([]);
});
