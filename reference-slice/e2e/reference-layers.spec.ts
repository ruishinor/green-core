import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PbfWriter } from "pbf";
import { chooseFromAddMenu } from "./open-add-menu";
import { selectPlacedMarking } from "./select-placed-marking";
import { axeViolations, brokenAriaRefs, horizontalOverflow, labelCollisions } from "./a11y/structure";
import { fixture as parcelFile } from "../tests/municipal-fixture";

// Deliberately synthetic. The live provider and service-worker restart
// qualification is separate. No test fixture may trigger a public request.
test.use({ serviceWorkers: "block" });

async function fixture(page: Page) {
  const calls: URL[] = [];
  const state = { fail: "", stop: false, addressAtCentre:false, addressLatitude:59.95, road:Buffer.alloc(0) };
  const headers = { "Access-Control-Allow-Origin": "*" };
  let image: Buffer, boundary: Buffer;
  await page.context().route("https://**/*", async route => {
    const url = new URL(route.request().url());
    const { hostname, pathname, searchParams } = url;
    calls.push(url);
    const json = (value: unknown) => route.fulfill({ headers, json: value });
    if (hostname === "cache.kartverket.no") return route.fulfill({ headers, contentType: "image/png", body: boundary });
    if (hostname === "metadata.maptiles.arcgis.com") {
      const past = pathname.includes("_2018_");
      return json({ features: [{ attributes: {
        SRC_DATE2: Date.parse(past ? "2011-08-12" : "2025-05-15"), NICE_DESC: "Sample",
        SRC_DESC: past ? "UC-G" : "GE01", SAMP_RES: 0.3, SRC_ACC: 8,
      } }] });
    }
    if (hostname === "wayback.maptiles.arcgis.com") {
      if (state.fail === "image") return route.fulfill({ headers, status: 204 });
      return route.fulfill({ headers, contentType: "image/jpeg", body: image });
    }
    if (hostname === "tiles-eu1.arcgis.com") {
      if (state.fail === "centre") return route.fulfill({headers,contentType:"image/png",body:boundary});
      if (state.fail === "edge" && !pathname.endsWith("/43851/132599")) return route.fulfill({headers,status:404});
      return route.fulfill({headers,contentType:"application/octet-stream",body:image});
    }
    if (hostname === "tiles.openfreemap.org") {
      if (state.fail === "roads") return route.fulfill({headers,status:503});
      if (pathname === "/planet") return json({ maxzoom: 14, tiles: [
        "https://tiles.openfreemap.org/planet/20261227_080001_pt/{z}/{x}/{y}.pbf",
      ] });
      return route.fulfill({ headers, contentType: "application/x-protobuf", body: state.road });
    }
    if (hostname === "wms.geonorge.no") {
      if (state.fail === "wms") return route.fulfill({ headers, status: 204 });
      if (searchParams.get("REQUEST") === "GetFeatureInfo") return route.fulfill({
        headers, contentType: "text/plain",
        body: "Layer 'teig'\n Feature 1:\n  objtype = 'Teig'\n  teigid = '603'\n  kommunenummer = '0301'\n  matrikkelnummertekst = '7/5'\n  noyaktighetsklasseteig = 'Gult'\n  oppdateringsdato = '2020-02-03'",
      });
      return route.fulfill({ headers, contentType: "image/png", body: boundary });
    }
    if (hostname === "api.kartverket.no" && pathname.endsWith("/punktsok")) {
      if (state.fail === "addresses") return route.fulfill({headers,status:503});
      return json({ metadata: { totaltAntallTreff: 1 }, adresser: [{
        adresseid: "192", adressenavn: "Prøvevei", nummer: 19, bokstav: "B", objtype: "Vegadresse",
        representasjonspunkt: { epsg: "EPSG:4326",
          lon:state.addressAtCentre ? Number(searchParams.get("lon")) : 11.05,
          lat:state.addressAtCentre ? Number(searchParams.get("lat")) : state.addressLatitude },
      }] });
    }
    if (hostname === "api.kartverket.no" && pathname.endsWith("/omrader")) {
      if (state.stop) return route.abort("connectionreset");
      return json({ type: "FeatureCollection", features: [{
        type: "Feature", geometry: { type: "Polygon", coordinates: [[
          [11.049,59.949],[11.051,59.949],[11.051,59.951],[11.049,59.951],[11.049,59.949],
        ]] }, properties: { objekttype: "Teig", kommunenummer: "0301", lokalid: 603, matrikkelnummertekst: "7/5",
          nøyaktighetsklasseteig: "Gult", oppdateringsdato: "2020-02-03", meterFraPunkt: 0 },
      }] });
    }
    // Simulate unavailable building and line data. Never fabricate quality.
    return route.abort();
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  const draw = await page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    m.jumpTo({ center: [11.05,59.95], zoom: 16 });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "green"; ctx.fillRect(0,0,8,256);
    const png = canvas.toDataURL("image/png");
    ctx.fillStyle = "#367"; ctx.fillRect(8,0,248,256);
    return [png, canvas.toDataURL("image/jpeg")];
  });
  [boundary, image] = draw.map(data => Buffer.from(data.split(",")[1], "base64"));
  const sheet = page.getByRole("dialog", { name: "Kartlag", exact: true });
  const open = async () => {
    await page.getByRole("button", { name: "Kartlag", exact: true }).click();
    await expect(sheet).toBeVisible();
  };
  const button = (name: string) => sheet.getByRole("button", { name, exact: true });
  const library = sheet.locator(".ref-library");
  const expand = async (download = false) => {
    const summary = library.locator(":scope > summary");
    if (!await library.evaluate((d: HTMLDetailsElement) => d.open)) await summary.click();
    if (download) {
      await expect(summary).toHaveText(/\(\d+\)$/);
      const section = library.locator(".ref-download");
      if (!await section.evaluate((d: HTMLDetailsElement) => d.open)) await section.locator("summary").click();
    }
  };
  return { open, sheet, button, calls, state, library, expand };
}

const read = (page: Page) => page.evaluate(async () => {
  const { db, core } = (window as any).__gc;
  const rows = await db.items.toArray();
  return {
    rows, drawing: core.isDrawing(), selected: rows.length && core.map.getFeatureState({ source: "gc-items", id: rows[0].id }).selected,
    center: core.map.getCenter().toArray().map((n: number) => +n.toFixed(6)), zoom: core.map.getZoom(),
  };
});
const labels = (page: Page) => page.evaluate(() => {
  const m = (window as any).__gc.core.map;
  const id = "gc-ref-50-addresses-houses";
  return !m.getLayer(id) ? null : m.queryRenderedFeatures({ layers: [id] }).map((f: any) => f.properties.house);
});

test("showing a private place stops live providers before moving and through reconnect", async ({ page, context }) => {
  test.setTimeout(120_000);
  const { open, button, calls } = await fixture(page);
  const layers = page.getByRole("button", { name: "Kartlag", exact: true });
  await open();
  await button("Kart").click();
  await expect(layers).toHaveAttribute("data-map-mode", "topo");
  await open();
  await button("Eiendomsgrenser").click();
  await button("Bildekart").click();
  await expect(page.locator(".ref-switch")).toContainText("15.05.2025");
  await expect.poll(() => labels(page)).toContain("19B");
  await expect.poll(() => calls.some(u => u.hostname === "wms.geonorge.no")).toBe(true);

  await page.getByRole("tab", { name: "Ressurser" }).click();
  const panel = page.locator(".preparedness-panel");
  await panel.getByRole("button", {name:"Legg til privat sted eller kontakt"}).click();
  await panel.getByLabel("Kort navn").fill("Privat sted");
  await panel.getByText("Søk med koordinater", { exact: true }).click();
  await panel.getByLabel("Lengdegrad (WGS84)").fill("11.074321");
  await panel.getByLabel("Breddegrad (WGS84)").fill("59.962291");
  await panel.getByRole("button", { name: "Lagre", exact: true }).click();
  const show = panel.getByRole("button", { name: "Vis på kart", exact: true });
  await expect(show).toBeEnabled();
  calls.length = 0;
  await show.click();
  await expect.poll(async () => (await read(page)).center).toEqual([11.074321, 59.962291]);
  await expect.poll(() => page.evaluate(() => {
    const map = (window as any).__gc.core.map;
    return !!map.getLayer("gc-private-places-point") &&
      map.queryRenderedFeatures({ layers: ["gc-private-places-point"] }).length > 0;
  }), { timeout: 15_000 }).toBe(true);
  await page.evaluate(() => (window as any).__gc.core.map.setZoom(17));
  // Cover both delayed coordinate requests (imagery date and house numbers).
  await page.waitForTimeout(800);
  expect(calls.map(u => u.hostname)).toEqual([]);
  await expect(layers).toHaveAttribute("data-map-mode", "local");
  const legend = page.locator(".preview-legend");
  await expect(legend).toContainText("Kart uten nett");
  await expect(legend).toBeInViewport({ ratio: 1 });
  const key = (await legend.boundingBox())!;
  const add = (await page.locator(".fab").boundingBox())!;
  expect(key.y + key.height <= add.y || key.x + key.width <= add.x).toBe(true);
  await expect(page.locator(".ref-switch")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("gc-map-mode-v1"))).toBe("topo");
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  await open();
  await expect(button("Uten nett")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Eiendomsgrenser")).toHaveAttribute("aria-pressed", "false");
  expect(calls.map(u => u.hostname)).toEqual([]);
  await button("Bildekart").click();
  await expect.poll(() => calls.some(u => u.hostname === "metadata.maptiles.arcgis.com")).toBe(true);
  await expect(page.locator(".preview-legend")).not.toContainText("Kart uten nett");
  expect((await read(page)).center).toEqual([11.074321, 59.962291]);
});

test("bundled house numbers appear only on bare offline detail at close zoom", async ({page,context})=>{
  test.setTimeout(120_000);
  const {open,button,sheet,calls}=await fixture(page);
  await page.setViewportSize({width:320,height:760});
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  const place=(zoom:number)=>page.evaluate(zoom=>{
    (window as any).__gc.core.map.jumpTo({center:[11.05017,59.95551],zoom});
  },zoom);
  const placed=()=>page.evaluate(()=>{
    const m=(window as any).__gc.core.map;
    const id="gc-ref-50-detail-numbers";
    if(!m.getLayer(id))return null;
    return m.queryRenderedFeatures({layers:[id]}).map((f:any)=>f.properties.addr_housenumber);
  });
  await place(17);
  await expect.poll(placed).toEqual([]);
  await place(18);
  // Real address features in the pinned, bundled MVT. Network layers in
  // this test are synthetic and only used to check switching.
  await expect.poll(placed,{timeout:25_000}).toContainEqual(expect.stringMatching(/^\d+\p{L}$/u));
  const initial=await read(page);
  expect(calls).toHaveLength(0);
  await open();
  await button("Bildekart").click();
  await expect.poll(placed).toBeNull();
  await page.getByRole("button",{name:"Lukk bildet"}).click();
  await expect.poll(placed).not.toBeNull();
  await open();
  await button("Eiendomsgrenser").click();
  await expect.poll(placed).toBeNull();
  await button("Eiendomsgrenser").click();
  const toggle=sheet.getByRole("checkbox",{name:"Husnummer ved nærvisning"});
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect.poll(placed).toBeNull();
  await context.setOffline(true);
  await toggle.check();
  await page.keyboard.press("Escape");
  await expect.poll(placed,{timeout:25_000}).toContainEqual(expect.stringMatching(/^\d+\p{L}$/u));
  expect(await read(page)).toEqual(initial);
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("hybrid, history and boundaries preserve the camera, authored selection and Terra Draw", async ({ page, isMobile }) => {
  const { open, sheet, button, calls } = await fixture(page);
  await chooseFromAddMenu(page, "Punkt");
  const rect = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = rect.x + rect.width * 0.32, y = rect.y + rect.height * 0.62;
  if (isMobile) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
  // IndexedDB can commit before React publishes the point and clears the
  // placement selection. Wait for the saved point to render before setting
  // the core-only selection so the pending save cannot overwrite it.
  await expect.poll(() => page.evaluate(async () => {
    const { core, db } = (window as any).__gc;
    const rows = await db.items.toArray();
    return rows.length === 1 && core.map.queryRenderedFeatures({ layers: ["gc-point"] })
      .some((feature: {id?: string | number}) => feature.id === rows[0].id);
  })).toBe(true);
  // The normal toolbar is hidden while drawing or reading a selection.
  // Exercise these core states across actual React layer switches.
  await page.evaluate(async () => {
    const { core, db } = (window as any).__gc, item = (await db.items.toArray())[0];
    core.setSelected(item.id);
    core.startDrawing("line", item.style);
  });
  const initial = await read(page);
  expect(initial).toMatchObject({ selected: true, drawing: true, zoom: 16 });
  await open();
  expect(calls).toHaveLength(0);
  await button("Bildekart").click();
  await expect(page.locator(".ref-switch")).toContainText("Satellitt · 15.05.2025");
  await expect.poll(() => labels(page)).toContain("19B");
  await expect(page.locator(".footer-map-credit")).toContainText("OpenFreeMap");
  await page.getByRole("button", { name: "Vis utgave 2018" }).click();
  await expect(page.locator(".ref-switch")).toContainText("Flyfoto · 12.08.2011");
  await expect.poll(() => labels(page)).toBeNull();
  await expect(page.locator(".footer-map-credit")).not.toContainText("OpenFreeMap");
  expect(await read(page)).toEqual(initial);
  await page.getByRole("button", { name: "Vis utgave 2026" }).click();
  await open();
  await button("Eiendomsgrenser").click();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect.poll(() => calls.some(url => url.searchParams.get("LAYERS") === "eiendomsgrense,hjelpelinje" &&
    url.searchParams.get("BBOX")?.split(",").filter(value => Number.isFinite(Number(value))).length === 4)).toBe(true);
  expect(await read(page)).toEqual(initial);
  await page.evaluate(() => {
    const { core } = (window as any).__gc;
    core.cancelDrawing(); core.setSelected(null);
  });
  await open();
  await button("Eiendom i kartmidten").click();
  await expect(page.locator(".ref-card")).toContainText("7/5");
  await expect(page.locator(".ref-card")).toContainText("03.02.2020");
  await page.getByRole("button", { name: "Lukk eiendomsinfo" }).click();
  await selectPlacedMarking(page, "point", !!isMobile, false);
  expect((await read(page)).rows).toEqual(initial.rows);
});

test("a stalled date lookup leaves a complete crop with an explicitly unknown capture",async ({page})=>{
  const {open,button,sheet,library,expand}=await fixture(page);
  await page.evaluate(()=>{
    // Compress only the two lookup deadlines, leaving the outer save
    // deadline and all tile and storage operations unchanged.
    const timeout=AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout=ms=>timeout(ms===30_000 ? 150 : ms);
    const request=window.fetch;
    (window as any).stalled=0;
    window.fetch=(url,init)=>{
      if (!String(url).startsWith("https://metadata.maptiles.arcgis.com/")) return request(url,init);
      (window as any).stalled++;
      return new Promise<Response>((_,reject)=>{
        init?.signal?.addEventListener("abort",()=>reject(init.signal?.reason),{once:true});
      });
    };
  });
  await open();await expand();
  await library.locator("form select").selectOption("wayback-2020");
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden({timeout:30000});
  await expect(page.locator(".ref-switch")).toContainText("ukjent dato");
  expect(await page.evaluate(()=>(window as any).stalled)).toBe(2);
  await open();await expand();
  await expect(library.locator("li")).toHaveCount(1);
  await expect(library.locator("li")).toContainText("utgave 2020");
});

test("an unavailable archive close-up costs one request and keeps wider areas available", async ({page}) => {
  const {open,sheet,button,library,expand,state,calls} = await fixture(page);
  await page.setViewportSize({width:320,height:760});
  await open(); await expand();
  const source = library.locator("form select");
  await source.selectOption("wayback-2018");
  const fine = library.getByRole("checkbox",{name:/Nærbilde/});
  await expect(fine).not.toBeChecked();
  await fine.check();
  state.fail = "image";
  await button("Last ned og vis").click();
  await expect(library.getByRole("alert")).toContainText("Slå av Nærbilde");
  await expect(library.locator("li")).toHaveCount(0);
  expect(calls).toHaveLength(1);
  expect(calls[0].pathname).toContain("/32337/18/");
  state.fail = "";
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  expect(calls.filter(url => url.hostname === "wayback.maptiles.arcgis.com").length).toBeLessThanOrEqual(17);
  expect(calls.some(url => url.pathname.endsWith("/MapServer/5/query"))).toBe(true);
  await open(); await expand(true);
  await expect(library.locator("li")).toContainText("nærbilde");
  await source.selectOption("wayback-2014");
  await expect(fine).not.toBeChecked();
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".ref-switch option")).toHaveCount(2);
  await expect(page.locator(".ref-switch option").first()).toContainText("12.08.2011 · nærbilde");
  await expect(page.locator(".ref-switch option:checked")).toContainText("ukjent dato");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("satellite mosaics show periods, preserve zoom on save and fit the landscape only on request", async ({page}) => {
  const {open,sheet,button,library,expand} = await fixture(page);
  await page.setViewportSize({width:320,height:760});
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "green"; ctx.fillRect(0,0,1024,1024);
    ctx.fillStyle = "blue"; ctx.fillRect(0,0,300,1024);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.route("https://wms.geonorge.no/skwms1/wms.sentinel2?**",route=>route.fulfill({
    headers:{"Access-Control-Allow-Origin":"*"},contentType:"image/png",body:Buffer.from(data,"base64"),
  }));
  const before = await read(page);
  await open(); await expand();
  await library.locator("form select").selectOption("sentinel-2025");
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  expect(await read(page)).toEqual(before);
  await expect(page.locator(".ref-switch")).toContainText("Satellitt · sommer 2025");
  await expect(page.locator(".footer-map-credit")).toContainText("Copernicus Sentinel-2 data (2025)");
  expect(await labels(page)).toBeNull();
  await page.getByRole("button",{name:/Vis hele utsnittet/}).click();
  expect((await read(page)).zoom).toBeLessThan(13);
  expect((await read(page)).center).toEqual(before.center);
  await open();
  await sheet.locator(".ref-details summary").click();
  await expect(sheet.locator(".ref-details")).toContainText("01.06.2025 – 31.08.2025");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("a municipal survey checks the centre before its neighbours and never stores a missing tile", async ({page}) => {
  const {open,sheet,state,library,button,expand,calls} = await fixture(page);
  await page.setViewportSize({width:320,height:760});
  await page.evaluate(() => {
    (window as any).__gc.core.map.jumpTo({center:[11.088859,59.998033],zoom:17});
  });
  const initial = await read(page);
  await open(); await expand();
  await library.locator("select").selectOption("lillestrom-hans");
  await expect(library).toContainText("120 m bredt");
  const save = button("Last ned og vis");
  state.fail = "centre";
  await save.click();
  await expect(library.getByRole("alert")).toContainText("Ingen dekning");
  expect(calls).toHaveLength(1);
  expect(calls[0].pathname).toMatch(/\/tile\/18\/43851\/132599$/);
  state.fail = "edge";
  await save.click();
  await expect(library.getByRole("alert")).toContainText("Kilden svarte ikke");
  await expect(library.locator("li")).toHaveCount(0);
  state.fail = "";
  const before = calls.length;
  await save.click();
  await expect(sheet).toBeHidden();
  expect(calls.length-before).toBe(9);
  expect(await read(page)).toEqual(initial);
  await expect(page.locator(".ref-switch")).toContainText(/Flyfoto · aug.*2023/);
  await expect(page.locator(".footer-map-credit")).toContainText("Dronegruppen i Lillestrøm kommune");
  expect(await labels(page)).toBeNull();
  await open();
  await sheet.locator(".ref-details summary").click();
  await expect(sheet.locator(".ref-details")).toContainText("16.08.2023 / 18.08.2023 / 22.08.2023 / 23.08.2023");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
});

test("carry a dated crop and a flight as files without street or workspace data", async ({page,context},info) => {
  test.setTimeout(150_000);
  const {open,sheet,button,library,expand,calls} = await fixture(page);
  await page.setViewportSize({width:320,height:760});
  await page.evaluate(()=>(window as any).__gc.core.map.jumpTo({center:[11.088859,59.998033],zoom:17}) && true);
  const files:string[]=[];
  for (const kind of ["wayback-2018","lillestrom-hans"]) {
    await open(); await expand(true);
    await library.locator("form select").selectOption(kind);
    if (kind==="wayback-2018") await library.getByRole("checkbox",{name:/Nærbilde/}).check();
    await button("Last ned og vis").click();
    await expect(sheet).toBeHidden();
    await open(); await expand();
    await library.getByRole("button",{name:/Valg for/}).click();
    await library.locator(".ref-take summary").click();
    const link = library.getByRole("link",{name:/Lagre bildefil/});
    await expect(link).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"),link.click()]);
    const path=info.outputPath(kind+".gcimage");
    await download.saveAs(path);
    const bytes=await readFile(path);
    const header=JSON.parse(bytes.subarray(0,bytes.indexOf(10)).toString());
    expect(header).toMatchObject({version:2,kind,side:kind==="wayback-2018" ? 768 : 400});
    expect(header.dates).toHaveLength(kind==="wayback-2018" ? 1 : 4);
    expect(Object.keys(header)).not.toEqual(expect.arrayContaining(["streets"]));
    expect(JSON.stringify(header)).not.toContain("http");
    files.push(path);
    const row=library.locator("li").filter({has:page.locator(".ref-take")});
    await row.getByRole("button",{name:"Slett",exact:true}).click();
    await row.getByRole("button",{name:"Slett utsnitt",exact:true}).click();
    await expect(library.locator("li")).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await context.setOffline(true);
  const count = calls.length;
  await open(); await expand();
  await library.locator(".ref-import summary").click();
  await library.locator("input[type=file]").setInputFiles(files);
  await expect(library.locator("li")).toHaveCount(2);
  await expect(library.locator("li").first()).toContainText("Importert");
  await library.locator("li").filter({hasText:"nærbilde"}).getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  const select=page.getByRole("combobox",{name:"Sammenlign utsnitt"});
  await expect(select.locator("option:checked")).toContainText("Flyfoto · 12.08.2011");
  const before = await read(page);
  await select.selectOption({index:1});
  await expect(page.locator(".footer-map-credit")).toContainText("Dronegruppen");
  expect(await read(page)).toEqual(before);
  expect(calls).toHaveLength(count);
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("carry sparse N5 linework on white paper with its sheet year and no modern numbers",async({page,context},info)=>{
  test.setTimeout(120_000);
  const {open,expand,library,button,sheet}=await fixture(page);
  await page.setViewportSize({width:320,height:740});
  const png=await page.evaluate(()=>{
    const c=document.createElement("canvas");
    c.width=c.height=1536;
    const ctx=c.getContext("2d")!;
    for(let i=16;i<1536;i+=64)ctx.fillRect(i,0,2,1536);
    return c.toDataURL().split(",")[1];
  });
  const headers={"Access-Control-Allow-Origin":"*"};
  await context.route("https://wms.geonorge.no/skwms1/wms.n5raster2?*",route=>{
    if (new URL(route.request().url()).searchParams.get("REQUEST")==="GetFeatureInfo") {
      return route.fulfill({headers,contentType:"text/plain",body:
        "Layer 'n5raster_foerstegang_metadata'\nFeature 1:\nAJOURAAR = '1975'\nKARTID = 'BP044-5-2'\n"});
    }
    return route.fulfill({headers,contentType:"image/png",body:Buffer.from(png,"base64")});
  });
  await open();await expand();
  await library.locator("form select").selectOption("n5");
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".ref-switch")).toContainText("N5 · 1975");
  await open();await expand();
  await library.getByRole("button",{name:/Valg for/}).click();
  await library.locator(".ref-take summary").click();
  const link=library.getByRole("link",{name:/Lagre kartutsnitt/});
  const [download]=await Promise.all([page.waitForEvent("download"),link.click()]);
  const path=info.outputPath("n5.gcimage");
  await download.saveAs(path);
  const bytes=await readFile(path),line=bytes.indexOf(10);
  expect(JSON.parse(bytes.subarray(0,line).toString())).toMatchObject({kind:"n5",dates:["1975"],sheet:"BP044-5-2",side:1536});
  const samples=await page.evaluate(async base64=>{
    const data=Uint8Array.from(atob(base64),v=>v.charCodeAt(0));
    const image=await createImageBitmap(new Blob([data],{type:"image/png"}));
    const ctx=document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(image,0,0); image.close();
    return [0,16].map(i=>Array.from(ctx.getImageData(i,0,1,1).data));
  },bytes.subarray(line+33).toString("base64"));
  expect(samples).toEqual([[255,255,255,255],[0,0,0,255]]);
  await button("Slett").click();
  await button("Slett utsnitt").click();
  await expect(library.locator("li")).toHaveCount(0);
  await context.setOffline(true);
  await library.locator(".ref-import summary").click();
  await library.locator("input[type=file]").setInputFiles(path);
  await library.getByRole("button",{name:"Gå til"}).click();
  await expect(page.locator(".ref-switch")).toContainText("N5 · 1975");
  expect(await labels(page)).toBeNull();
  await open();
  await sheet.locator(".ref-details summary").click();
  await expect(sheet.locator(".ref-details")).toContainText("BP044-5-2");
  await expect(sheet.getByText(/Åpne et eiendomskart/)).toHaveCount(0);
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("an interrupted area never joins the library, and a damaged area is recoverable", async ({ page }) => {
  const { open, sheet, state, library, button, expand } = await fixture(page);
  const save = button("Last ned og vis");
  await open(); await expand();
  await library.getByRole("textbox", { name:"Navn på utsnitt" }).fill("Testområdet");
  await save.click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".ref-status")).toContainText("Bare teigomriss");
  await open(); await button("Eiendom i kartmidten").click();
  await expect(page.locator(".ref-card")).toContainText("603");
  await page.getByRole("button", { name: "Lukk eiendomsinfo" }).click();
  state.stop = true;
  await open(); await expand(true); await save.click();
  await expect(sheet.getByRole("alert")).toContainText("Kilden svarte ikke");
  await expect(library.locator("li")).toHaveCount(1);
  // A fresh app instance still lists the intact saved entry with its data.
  await page.reload(); await page.waitForFunction(() => !!(window as any).__gc?.ready);
  await open(); await expand();
  await expect(library.locator("li")).toContainText("Testområdet");
  await button("Gå til").click(); await expect(sheet).toBeHidden();
  expect(await read(page)).toMatchObject({ rows: [], center: [11.05,59.95] });
  await page.evaluate(() => new Promise<void>((resolve,reject) => {
    const request = indexedDB.open("gc-personal-reference-areas");
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("payloads", "readwrite");
      transaction.objectStore("payloads").clear();
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = reject;
    };
    request.onerror = reject;
  }));
  await open(); await expand(); await button("Gå til").click();
  await expect(sheet.getByRole("alert")).toContainText("skadet");
  await library.getByRole("button", { name: /Valg for/ }).click();
  await library.getByRole("button", { name: "Slett", exact: true }).click();
  await button("Slett utsnitt").click();
  await expect(library.locator("li")).toHaveCount(0);
});

test("going to a distant parcel pack leaves the previous historical photo and restores the correct labels", async ({ page }) => {
  const {open, expand, library, button, sheet} = await fixture(page);
  await open(); await expand();
  await library.locator("form select").selectOption("wayback-2018");
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".ref-switch")).toContainText("12.08.2011");
  expect(await labels(page)).toBeNull();
  await open(); await expand(true);
  await library.locator("form select").selectOption("parcels");
  await button("Last ned og vis").click();
  await expect(sheet).toBeHidden();
  expect(await labels(page)).toBeNull();
  await open();
  await sheet.getByRole("checkbox",{name:"Veier og husnummer fra eiendomskartet"}).check();
  await page.keyboard.press("Escape");
  await expect.poll(() => labels(page)).toContain("19B");
  await open(); await expand();
  await library.locator(".ref-import summary").click();
  await library.locator("input[type=file]").setInputFiles({
    name:"Vest.gcparcel", mimeType:"application/octet-stream", buffer:parcelFile().pack(),
  });
  await expect(library.locator("li")).toHaveCount(3);
  expect((await read(page)).center).toEqual([11.05,59.95]);
  await library.locator("li").filter({hasText:"Vest"}).getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".ref-date")).toHaveCount(0);
  await expect(page.locator(".ref-municipality")).toContainText("5001");
  await expect.poll(() => page.evaluate(() => !!(window as any).__gc.core.map.getSource("gc-ref-10-image"))).toBe(false);
  await expect.poll(() => labels(page)).toContain("19B");
  expect((await read(page)).center).toEqual([10.32,63.35]);
  await expect(page.locator(".footer-map-credit")).toContainText("NVDB");
});

test("nearby parcel numbers follow search beyond a recent crop and survive independent street failures",async({page,context})=>{
  test.setTimeout(150_000);
  const {open,expand,library,sheet,button,state}=await fixture(page);
  // One north-south road beside the search point in z14 tile 8694/4762.
  const tile=new PbfWriter();
  tile.writeMessage(3,(_,layer)=>{
    layer.writeVarintField(15,2);
    layer.writeStringField(1,"transportation");
    layer.writeStringField(3,"class");
    layer.writeMessage(4,(_,value)=>value.writeStringField(1,"minor"),null);
    layer.writeMessage(2,(_,line)=>{
      line.writePackedVarint(2,[0,0]);
      line.writeVarintField(3,2);
      line.writePackedVarint(4,[9,3693*2,0,10,0,4095*2]);
    },null);
  },null);
  state.road=Buffer.from(tile.finish());
  const save=async(kind:"wayback-2026"|"parcels")=>{
    await open(); await expand(true);
    await library.locator("form select").selectOption(kind);
    await button("Last ned og vis").click();
    await expect(sheet).toBeHidden();
  };
  const centre=()=>page.evaluate(()=>{
    (window as any).__gc.core.map.jumpTo({center:[11.05,59.95],zoom:16});
  });
  const bar=page.getByRole("search"), field=bar.getByRole("combobox");
  const chosen=()=>page.evaluate(()=>{
    const m=(window as any).__gc.core.map,id="gc-ref-60-chosen-number";
    if(!m.getLayer(id))return [];
    return m.queryRenderedFeatures(m.project(m.getCenter()),{layers:[id]}).map((f:any)=>f.properties.house);
  });
  const find=async()=>{
    await context.setOffline(true);
    await expect(field).toHaveAttribute("placeholder","Søk i utsnittet");
    await field.fill("Prøvevei 19B");
    await bar.getByRole("option").click();
    await expect.poll(chosen).toEqual(["19B"]);
    expect((await read(page)).center).toEqual([11.05,59.95214]);
    await expect(page.locator(".ref-switch")).toContainText("15.05.2025");
    await expect(page.locator(".footer-map-credit")).toContainText("OpenFreeMap");
    await expect.poll(()=>page.evaluate(()=>{
      const m=(window as any).__gc.core.map;
      return m.queryRenderedFeatures({layers:["gc-ref-20-roads-roads"]}).length;
    })).toBeGreaterThan(0);
    await expect(page.locator(".ref-status")).not.toContainText("Noen navn eller nummer mangler");
    await field.fill("");
    await expect.poll(chosen).toEqual([]);
    await context.setOffline(false);
    await centre();
  };
  await save("wayback-2026");
  await expect.poll(()=>labels(page)).toContain("19B");
  // 238 m north, within the parcel radius but outside this 459 m image.
  state.addressLatitude=59.95214;
  state.fail="roads";
  await save("parcels");
  await find();
  state.fail="addresses";
  await save("wayback-2026");
  await find();
  // A parcel download without points must not blank a photograph with them.
  state.addressLatitude=59.95;
  state.fail="";
  await save("wayback-2026");
  state.fail="addresses";
  await save("parcels");
  await expect.poll(()=>labels(page)).toContain("19B");
  await context.setOffline(true);
  await expect(field).toHaveAttribute("placeholder","Søk i utsnittet");
  await field.fill("Prøvevei 19B");
  await bar.getByRole("option").click();
  await expect.poll(chosen).toEqual(["19B"]);
  expect((await read(page)).center).toEqual([11.05,59.95]);
});

test("a municipal choice controls house numbers and roads over recent images, including missing image addresses",async({page})=>{
  test.setTimeout(150_000);
  const {open,expand,sheet,library,button,state}=await fixture(page);
  state.addressAtCentre=true;
  const jump=(lon:number)=>page.evaluate(x=>{
    (window as any).__gc.core.map.jumpTo({center:[x,63.35],zoom:17});
  },lon);
  await jump(10.32);
  await open(); await expand();
  await library.locator(".ref-import summary").click();
  const files=["5001","5002"].map((id,i)=>{
    const f=parcelFile(false,id);
    Object.assign(f.data.features[3].properties,{house:i ? "9C" : "7A"});
    return {name:id+".gcparcel",mimeType:"application/octet-stream",buffer:f.pack()};
  });
  await library.locator("input[type=file]").setInputFiles(files);
  await expect(library.locator("li")).toHaveCount(2);
  const save=async()=>{
    await expand(true);
    await library.locator("form select").selectOption("wayback-2026");
    await button("Last ned og vis").click();
    await expect(sheet).toBeHidden();
  };
  await save();
  await expect.poll(()=>labels(page)).toContain("19B");
  await open(); await expand();
  await library.locator("li").filter({hasText:"5001"}).getByRole("button",{name:"Gå til"}).click();
  const select=page.getByRole("combobox",{name:"Bytt kommunefil"});
  // Wait on the rendered symbol. The selector and layer can update before
  // the map worker finishes layout or the first frame after the switch.
  const placed=(house:string)=>page.waitForFunction(house=>{
    const map=(window as any).__gc.core.map;
    const id="gc-ref-50-addresses-houses";
    return !!map.getLayer(id) && map.queryRenderedFeatures({layers:[id]})
      .some((f:any)=>f.properties.house===house);
  },house,{timeout:20_000});
  const local=async(house:string)=>{
    await placed(house);
    expect(await labels(page)).not.toContain("19B");
    await expect(page.locator(".footer-map-credit")).toContainText("NVDB");
  };
  await local("7A");
  const position=await read(page);
  await select.selectOption({index:1});
  await local("9C");
  expect(await read(page)).toEqual(position);
  state.fail="addresses";
  await open(); await expand(); await save();
  await local("9C");
  state.fail="";
  await page.getByRole("button",{name:"Lukk bildet"}).click();
  await open(); await button("Bildekart").click();
  await local("9C");
  await jump(10.34);
  await expect(select).toHaveCount(0);
  await placed("19B");
  await jump(10.32);
  await local("9C");
});

test("missing imagery and cadastral tiles have independent warnings on a narrow screen", async ({ page }) => {
  const { open, state, button, expand, library } = await fixture(page);
  await page.setViewportSize({ width: 320, height: 760 });
  state.fail = "image";
  await open(); await expand();
  expect(await brokenAriaRefs(page)).toEqual([]);
  expect(await labelCollisions(page)).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
  await library.locator(":scope > summary").click();
  await button("Bildekart").click();
  const alert = page.locator(".ref-status [role=alert]");
  await expect(alert).toContainText("Bilder mangler");
  state.fail = "wms";
  await open(); await button("Eiendomsgrenser").click();
  await page.keyboard.press("Escape");
  await expect(alert).toContainText("Bilder mangler");
  await page.getByRole("button", { name: "Lukk bildet" }).click();
  await expect(alert).toContainText("eiendomsdata");
  await open(); await button("Eiendomsgrenser").click();
  await page.keyboard.press("Escape");
  await expect(alert).toHaveCount(0);
  const overflow = await horizontalOverflow(page);
  expect(overflow.scrollWidth, overflow.offenders.join(", ")).toBeLessThanOrEqual(overflow.vw);
});
