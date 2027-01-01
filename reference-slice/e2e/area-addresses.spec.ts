import { expect,test } from "@playwright/test";
import { fixture } from "../tests/municipal-fixture";
import { brokenAriaRefs, horizontalOverflow } from "./a11y/structure";

test("a personal offline search finds street, cadastral and building numbers without submitting an offline query on reconnect", async ({page,context}) => {
  test.setTimeout(120_000);
  // Check at the fetch boundary. With a real worker on reload, WebKit
  // can bypass context routing even when the requests appear in a trace.
  await page.addInitScript(()=>{
    const queries:string[] = [];
    (window as any).__searchRequests = queries;
    const fetch = window.fetch.bind(window);
    window.fetch = async (input,init) => {
      const url = new URL(input instanceof Request ? input.url : String(input), location.href);
      if (url.pathname.includes("adresser/") || url.pathname.includes("stedsnavn/")) {
        queries.push(url.pathname+" "+url.searchParams.get("sok"));
        throw new TypeError("Search provider unavailable");
      }
      return fetch(input,init);
    };
  });
  const lookups = () => page.evaluate(()=>(window as any).__searchRequests.slice().sort());
  await page.setViewportSize({width:320,height:760});
  await page.goto("/");
  const ready = () => page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await ready();
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const layers = page.getByRole("button",{name:"Kartlag",exact:true});
  const sheet = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = sheet.locator(".ref-library");
  const open = async () => {
    await layers.click();
    await library.locator(":scope > summary").click();
  };
  await open();
  await library.locator(".ref-import summary").click();
  const sample=fixture(true);
  Object.assign(sample.data.features[3].properties,{positionVerified:false});
  // At maximum zoom the street number still collides with the longer
  // cadastral number. The chosen number should be visible and inspectable.
  const neighbour = structuredClone(sample.data.features[3]);
  Object.assign(neighbour.properties,{sourceId:"8",house:"20",street:"Torget"});
  neighbour.geometry.coordinates = [10.3205,63.35025];
  sample.data.features.push(neighbour);
  sample.header.counts.address++;
  await library.locator("input[type=file]").setInputFiles({
    name:"Test.gcparcel",mimeType:"application/octet-stream",buffer:sample.pack(),
  });
  await expect(library.locator("li")).toHaveCount(1);
  await page.reload();
  await ready();
  const bar = page.getByRole("search");
  const field = bar.getByRole("combobox");
  // Begin typing without an open area, then open one while still offline.
  await field.fill("Prøveveien");
  await open();
  await library.getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  await expect(field).toHaveAttribute("placeholder","Søk i utsnittet");
  await field.focus();
  await expect(bar.getByRole("option")).toContainText("Prøveveien 19B");
  await context.setOffline(false);
  await expect(field).not.toHaveAttribute("placeholder","Søk i utsnittet");
  await field.press("Enter");
  await expect(field).toHaveValue("Prøveveien 19B");
  await context.setOffline(true);
  await field.fill("testveg 88");
  await expect(bar.getByRole("status")).toContainText("Ingen treff i utsnittet");
  await field.fill("pro 19 b");
  await expect(bar.getByRole("option")).toContainText("Prøveveien 19B");
  await expect(bar.getByRole("option")).toContainText("Plassering ikke bekreftet i kilden");
  await field.press("ArrowDown");
  expect(await brokenAriaRefs(page)).toEqual([]);
  await field.press("Enter");
  const camera = () => page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    return {center:m.getCenter().toArray().map((v:number)=>+v.toFixed(6)),zoom:m.getZoom()};
  });
  await expect.poll(camera).toEqual({center:[10.32,63.35],zoom:18});
  await field.fill("99/9-2");
  const row = bar.getByRole("option");
  await expect(row).toContainText("Matrikkeladresse");
  await expect(row).toContainText("Plassering ikke bekreftet");
  await row.click();
  await expect.poll(camera).toEqual({center:[10.3205,63.35025],zoom:18});
  const centre = async (layer:string) => {
    await page.waitForFunction(id=>{
      const m = (window as any).__gc.core.map;
      return !!m.getLayer(id) && !!m.queryRenderedFeatures(m.project(m.getCenter()),{layers:[id]}).length;
    },layer);
    await page.locator(".maplibregl-canvas").click();
  };
  const chosen = "gc-ref-60-chosen-number";
  const drawn = () => page.evaluate(id => {
    const m = (window as any).__gc.core.map;
    const layers = [id,"gc-ref-50-addresses-houses","gc-ref-50-addresses-cadastral","gc-ref-40-parcels-buildings"]
      .filter(layer=>m.getLayer(layer));
    if (!layers.length) return [];
    return m.queryRenderedFeatures(m.project(m.getCenter()),{layers})
      .map((f:any)=>f.layer.id+":"+f.properties.sourceId);
  },chosen);
  await expect.poll(drawn).toEqual([chosen+":7"]);
  await centre(chosen);
  const card = page.locator(".ref-card");
  await expect(card).toContainText("Matrikkeladresse 99/9-2");
  await expect(card).toContainText("Teig ved punktet");
  await expect(card).toContainText("Plassering ikke bekreftet");
  await card.getByRole("button").click();
  await field.fill("888888");
  await expect(row).toHaveCount(0);
  await expect.poll(drawn).toEqual(["gc-ref-50-addresses-houses:8"]);
  await field.fill("Torget 20");
  await row.click();
  await expect.poll(drawn).toEqual([chosen+":8"]);
  await layers.click();
  const labels=sheet.getByRole("checkbox",{name:"Dagens veier og husnummer"});
  await labels.uncheck();
  await expect.poll(drawn).toEqual([]);
  await labels.check();
  await expect.poll(drawn).toEqual([chosen+":8"]);
  await page.keyboard.press("Escape");
  await field.fill("");
  await layers.click();
  await sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"}).check();
  await page.keyboard.press("Escape");
  await field.fill("888888");
  await expect(row).toContainText("Bygningsnummer");
  await field.press("Enter");
  await expect.poll(camera).toEqual({center:[10.32,63.35],zoom:18});
  await expect.poll(drawn).toEqual([chosen+":5"]);
  await centre(chosen);
  await expect(card).toContainText("Bygningsnummer 888888");
  await expect(card).toContainText("rammetillatelse");
  await card.getByRole("button").click();
  await field.fill("Prøveveien");
  await expect.poll(drawn).toEqual(["gc-ref-40-parcels-buildings:5"]);
  await context.setOffline(false);
  await field.fill("Prøveveien 19");
  await expect(row).toContainText("Lagret utsnitt");
  await field.press("Enter");
  await expect(field).toHaveValue("Prøveveien 19B");
  await field.press("End");
  await field.press("Backspace");
  await expect(row).toContainText("Lagret utsnitt");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await lookups()).toEqual([]);
  await field.fill("");
  await field.fill("Nytt søk");
  await expect.poll(lookups).toEqual(["/adresser/v1/sok Nytt søk*","/stedsnavn/v1/navn Nytt søk"]);
  expect(await page.evaluate(() => (window as any).__gc.db.items.count())).toBe(0);
});
