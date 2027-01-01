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

test("Enter inspects only the chosen building at its own point in the active parcel file", async ({page,context}) => {
  test.setTimeout(120_000);
  // A controlling worker can handle requests before Playwright routing.
  // Guard the actual fetch boundary during startup, then disable the network.
  await page.addInitScript(()=>{
    const fetch = window.fetch.bind(window);
    window.fetch = async (input,init) => {
      const url = new URL(input instanceof Request ? input.url : String(input), location.href);
      if (url.protocol === "https:" && url.origin !== location.origin) throw new TypeError("Offline fixture");
      return fetch(input,init);
    };
  });
  await page.setViewportSize({width:320,height:740});
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  const layers = page.getByRole("button",{name:"Kartlag",exact:true});
  const panel = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = panel.locator(".ref-library");
  const toggle = panel.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"});
  const inspect = panel.getByRole("button",{name:"Eiendom i kartmidten"});
  const card = page.locator(".ref-card");
  const close = card.getByRole("button",{name:"Lukk eiendomsinfo"});
  const point = [10.32012345,63.35024678];
  // Both files reuse source ID 5 at the same point, with different records.
  const files = ["5001","5002"].map((id,index) => {
    const sample = fixture(false,id);
    const building = sample.data.features[4];
    building.geometry.coordinates = point;
    Object.assign(building.properties,{number:index ? "777777" : "888888",status:"FA",updated:"2020-06-15"});
    return {name:id+".gcparcel",mimeType:"application/octet-stream",buffer:sample.pack()};
  });
  await layers.press("Enter");
  await library.locator(":scope > summary").press("Enter");
  await library.locator(".ref-import summary").press("Enter");
  await library.locator("input[type=file]").setInputFiles(files);
  await expect(library.locator("li")).toHaveCount(2);
  await library.locator("li").filter({hasText:"5001"}).getByRole("button",{name:"Gå til"}).press("Enter");
  await layers.press("Enter");
  await toggle.press("Space");
  await page.keyboard.press("Escape");
  const field = page.getByRole("search").getByRole("combobox");
  await field.fill("888888");
  await expect(page.getByRole("search").getByRole("option")).toContainText("Bygningsnummer");
  await field.press("Enter");
  const chosen = () => page.waitForFunction(() => {
    const m = (window as any).__gc.core.map, id = "gc-ref-60-chosen-number";
    return m.getLayer(id) && m.queryRenderedFeatures(m.project(m.getCenter()),{layers:[id]})[0]?.properties.number === "888888";
  });
  await chosen();
  await page.locator(".maplibregl-canvas").click();
  await expect(card).toContainText("Bygningsnummer 888888");
  await expect(card).toContainText("Byggstatus · FA");
  await expect(card).toContainText("Oppdatert 15.06.2020");
  await expect(card).toContainText("Plassering ikke bekreftet");
  await expect(card).toContainText("Teig ved punktet · 5001 · 99/9");
  // This phone height left the final line partly hidden while the search
  // bar was still visible. A DOM hit test alone missed a solid block
  // painted over the map by the scrolling element's own background.
  await expect.poll(() => card.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  const map = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const sample = await page.screenshot({scale:"css",clip:{
    x:Math.floor(map.x + map.width/2) - 40, y:Math.floor(map.y + map.height/2) + 25, width:70, height:40
  }});
  // The centre of this fixture is grey with green boundaries. A second
  // pane of solid white below the selected number hid both in Chromium.
  expect(await page.evaluate(async base64 => {
    const data = Uint8Array.from(atob(base64),v=>v.charCodeAt(0));
    const image = await createImageBitmap(new Blob([data],{type:"image/png"}));
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(image,0,0); image.close();
    return ctx.getImageData(0,0,70,40).data.some(channel => channel < 240);
  },sample.toString("base64"))).toBe(true);
  const checkClear = () => card.evaluate(el => {
    const map = document.querySelector(".maplibregl-canvas")!.getBoundingClientRect();
    return el.getBoundingClientRect().bottom < map.top + map.height / 2;
  });
  await expect.poll(checkClear).toBe(true);
  const tapped = await card.innerText();
  await close.press("Enter");
  // Resize moves the map and dismisses an open inspection. Open the same
  // building from the keyboard after the short layout settles.
  await page.setViewportSize({width:320,height:568});
  await chosen();
  await layers.press("Enter");
  await inspect.press("Enter");
  await expect(card).toHaveText(tapped,{useInnerText:true});
  await expect.poll(checkClear).toBe(true);
  await expect(close).toBeInViewport({ratio:1});
  await close.press("Enter");
  await page.setViewportSize({width:320,height:760});

  const onlyParcel = async (id:string) => {
    await inspect.press("Enter");
    await expect(card).toContainText("Eiendom · "+id+" · 99/9");
    await expect(card).not.toContainText("Bygningsnummer");
    await close.press("Enter");
  };
  const move = async (zoom:number,offset=0) => page.evaluate(({point,zoom,offset}) => {
    (window as any).__gc.core.map.jumpTo({center:[point[0]+offset,point[1]],zoom});
  },{point,zoom,offset});
  // The same glyph still covers the centre. Its source point has moved off it.
  await move(18,0.0000001);
  await chosen();
  await layers.press("Enter");
  await onlyParcel("5001");
  await move(17);
  await layers.press("Enter");
  await onlyParcel("5001");
  await move(18);
  await layers.press("Enter");
  await toggle.press("Space");
  await onlyParcel("5001");
  await layers.press("Enter");
  await toggle.press("Space");
  await page.keyboard.press("Escape");
  await chosen();
  const switcher = page.getByRole("combobox",{name:"Bytt kommunefil"});
  const other = switcher.locator("option").filter({hasText:/^5002 /});
  await switcher.selectOption(await other.evaluate((option:HTMLOptionElement) => option.value));
  await expect(switcher.locator("option:checked")).toContainText("5002");
  await layers.press("Enter");
  await onlyParcel("5002");
});
