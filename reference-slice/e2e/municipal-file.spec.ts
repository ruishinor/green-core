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
  await expect(library.locator(".file-button")).toHaveText("Velg filer");
  await expect(library.locator(".file-choice-name")).toHaveText("Ingen fil valgt");
  await input.setInputFiles(file);
  await expect(library.getByRole("status")).toContainText("Lagt til · Utsnitt");
  await expect(library.locator(".file-choice-name")).toHaveText(file.name);
  await expect(input).toHaveValue("");
  await input.setInputFiles(file);
  await expect(library.getByRole("status")).toContainText("Fra før · Utsnitt");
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
  // The casing must never turn a disputed boundary into a solid line.
  const dashLengths = await page.evaluate(() => {
    const map = (window as any).__gc.core.map;
    return ["uncertain-casing","uncertain"].map(suffix => {
      const id = "gc-ref-40-parcels-" + suffix;
      const width = map.getPaintProperty(id, "line-width");
      return map.getPaintProperty(id, "line-dasharray").map((n:number) => n * width);
    });
  });
  expect(dashLengths).toEqual([[14,6],[14,6]]);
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
  await expect(library.locator("li")).toHaveCount(1);
  await expect(library.locator("form")).toBeHidden();
  await library.locator(".ref-download summary").click();
  await expect(library.locator("form")).toBeVisible();
  await context.setOffline(true);
  await expect(library.locator("form")).toHaveCount(0);
  await library.locator(":scope > summary").click();
  await expect(sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"})).toBeChecked();
  await page.keyboard.press("Escape");
  await expect.poll(() => drawn("gc-ref-40-parcels-buildings")).toContainEqual(expect.objectContaining({number:"888888"}));
  expect(await drawn("gc-ref-50-addresses-houses")).toHaveLength(0);
  expect(await page.evaluate(() => (window as any).__gc.db.items.count())).toBe(0);
  expect(requests).toHaveLength(0);
});

function neighbours(sample:ReturnType<typeof fixture>,edge:number) {
  const first=structuredClone(sample.data.features[0]);
  first.geometry.coordinates=[[[[10.319,63.349],[edge,63.349],[edge,63.351],[10.319,63.351],[10.319,63.349]]]];
  const next=structuredClone(first);
  next.geometry={type:"Polygon",coordinates:[[
    [edge,63.349],[10.322,63.349],[10.322,63.351],[edge,63.351],[edge,63.349],
  ]]};
  Object.assign(next.properties,{sourceId:"1234",number:"99/10",uuid:"aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa"});
  return [first,next];
}

test("a guide-only clip still allows parcel inspection without inventing property lines or numbers", async ({page,context}) => {
  await page.setViewportSize({width:320,height:660});
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const sheet=page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library=sheet.locator(".ref-library");
  const layers=page.getByRole("button",{name:"Kartlag",exact:true});
  await layers.click();
  await library.locator(":scope > summary").click();
  await library.locator(".ref-import summary").click();
  const sample=fixture(false,"2100");
  // A centre rounded to six decimals would silently choose one neighbour.
  const edge=10.3210004;
  sample.data.features=[...neighbours(sample,edge),sample.data.features[2]];
  const buffer=sample.pack({
    sources:{...sample.header.sources,roads:undefined},unavailable:["roads"],
    counts:{...sample.header.counts,parcel:2,boundary:0,building:0,address:0,road:0},
  });
  await library.locator("input[type=file]").setInputFiles({name:"Guide.gcparcel",mimeType:"application/octet-stream",buffer});
  await library.getByRole("button",{name:"Gå til"}).click();
  await expect(page.locator(".ref-status")).toContainText("Ingen eiendomsgrenser i utsnittet.");
  await expect(page.locator(".ref-status [role=alert]")).toHaveCount(0);
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  await layers.click();
  await expect(sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"})).toBeDisabled();
  await sheet.getByRole("button",{name:"Eiendom i kartmidten"}).click();
  await expect(page.locator(".ref-card")).toContainText("99/9");
  // No invisible polygon tiles are needed for the local point lookup.
  const kinds = await page.evaluate(async()=>{
    const layer=(window as any).__gc.core.map.getSource("gc-ref-40-parcels");
    return (await layer.getData()).features.map((f:any)=>f.properties.kind);
  });
  expect(kinds).toEqual(["helper"]);
  const at=async(lon:number,text:string)=>{
    await page.getByRole("button",{name:"Lukk eiendomsinfo"}).click();
    await page.evaluate(x=>{ (window as any).__gc.core.map.jumpTo({center:[x,63.35]}); },lon);
    await layers.click();
    await sheet.getByRole("button",{name:"Eiendom i kartmidten"}).click();
    await expect(page.locator(".ref-card")).toContainText(text);
  };
  await at(edge,"Flere teiger ved punktet");
  await expect(page.locator(".ref-card")).not.toContainText("99/");
  await at(10.3215,"99/10");
  await at(10.323,"Ingen teig her i denne kommunefilen");
  await at(10.34,"Utenfor lagret eiendomsområde");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});

test("the original label point on a shared edge wins over the tile's approximate position",async ({page,context})=>{
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  const sheet=page.getByRole("dialog",{name:"Kartlag",exact:true});
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  const lib=sheet.locator(".ref-library");
  await lib.locator(":scope > summary").click();
  await lib.locator(".ref-import summary").click();
  const sample=fixture();
  sample.data.features=[...neighbours(sample,10.32),...sample.data.features.slice(1)];
  const buffer=sample.pack({counts:{...sample.header.counts,parcel:2}});
  await lib.locator("input[type=file]").setInputFiles({name:"Edge.gcparcel",mimeType:"application/octet-stream",buffer});
  await lib.getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  const placed=await page.waitForFunction(()=>{
    const m=(window as any).__gc.core.map,id="gc-ref-50-addresses-houses";
    return m.getLayer(id) && m.queryRenderedFeatures(m.project(m.getCenter()),{layers:[id]})[0]?.geometry.coordinates[0];
  });
  expect(await placed.jsonValue()).not.toBe(10.32);
  await page.locator(".maplibregl-canvas").click();
  const card=page.locator(".ref-card");
  await expect(card).toContainText("Prøveveien 19B");
  await expect(card).toContainText("Flere teiger ved punktet");
  await expect(card).not.toContainText("99/");
});

test("switch overlapping municipality files in place without mixing IDs, street search or building labels", async ({page,context})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:320,height:760});
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30_000});
  await context.setOffline(true);
  const sheet=page.getByRole("dialog",{name:"Kartlag",exact:true});
  const lib=sheet.locator(".ref-library");
  const layers=page.getByRole("button",{name:"Kartlag",exact:true});
  await layers.click();
  await lib.locator(":scope > summary").click();
  await lib.locator(".ref-import summary").click();
  const files=["5001","5002"].map((id,index)=>{
    const example=fixture(false,id);
    Object.assign(example.data.features[1].properties,{administrative:"Kommunegrense"});
    if (index) {
      Object.assign(example.data.features[3].properties,{street:"Nabogata"});
      Object.assign(example.data.features[4].properties,{number:"777777"});
    }
    return {name:id+".gcparcel",mimeType:"application/octet-stream",buffer:example.pack()};
  });
  await lib.locator("input[type=file]").setInputFiles(files);
  await expect(lib.locator("li")).toHaveCount(2);
  await lib.locator("li").filter({hasText:"5001"}).getByRole("button",{name:"Gå til"}).click();
  await expect(sheet).toBeHidden();
  await page.evaluate(()=>{(window as any).__gc.core.map.jumpTo({zoom:18,bearing:23})});
  await layers.click();
  await sheet.getByRole("checkbox",{name:"Bygningsnummer ved nærvisning"}).check();
  await page.keyboard.press("Escape");
  const select=page.getByRole("combobox",{name:"Bytt kommunefil"});
  const confirm = async (number:string) => page.waitForFunction(number=>{
    const m=(window as any).__gc.core.map;
    const buildings="gc-ref-40-parcels-buildings", limit="gc-ref-40-parcels-municipal-limit";
    return !!m.getLayer(limit) && !!m.getLayer(buildings) &&
      m.queryRenderedFeatures({layers:[buildings]}).some((f:any)=>f.properties.number===number);
  },number);
  const position=()=>page.evaluate(()=>{
    const map=(window as any).__gc.core.map;
    return [map.getCenter().toArray(),map.getZoom(),map.getBearing()];
  });
  await confirm("888888");
  const before=await position();
  // The selected municipality keeps its position for native keyboard navigation.
  const switchTo = async (number: string) => {
    const option = select.locator("option").filter({hasText:new RegExp("^"+number+" ")});
    await select.selectOption(await option.evaluate((o: HTMLOptionElement) => o.value));
  };
  await switchTo("5002");
  await confirm("777777");
  await expect(select.locator("option:checked")).toContainText("5002");
  expect(await position()).toEqual(before);
  const bar=page.getByRole("search");
  const field=bar.getByRole("combobox");
  await field.fill("Prøveveien");
  await expect(bar.getByRole("status")).toContainText("Ingen treff i utsnittet");
  await field.fill("Nabogata");
  await expect(bar.getByRole("option")).toContainText("Nabogata 19B");
  await expect(bar.getByRole("option")).toContainText("Ingen opplysninger om kontroll");
  await field.press("Escape");
  await switchTo("5001");
  await confirm("888888");
  expect(await position()).toEqual(before);
  await expect(page.getByRole("button",{name:"Frakoblet · Lagringsstatus",exact:true})).toBeVisible();
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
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
  await expect(library.locator(".file-choice-name")).toHaveText("6 filer valgt");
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
  await expect(library.locator(":scope > summary")).toContainText("(6)");
  await library.locator(".ref-import summary").click();
  const filter = library.getByLabel("Filtrer lagrede kart");
  await filter.fill("5001 eiendom 2026");
  await expect(library.locator(".ref-filter [role=status]")).toHaveText("Treff 6 / 6");
  const titles = new Set<string>();
  for (let i=1; i<=3; i++) {
    await expect(library.locator(".ref-pages [role=status]")).toHaveText(i+" / 3");
    await expect(rows).toHaveCount(2);
    for (const title of await rows.locator("strong").allTextContents()) titles.add(title);
    if (i<3) await library.getByRole("button",{name:"Neste",exact:true}).click();
  }
  expect([...titles].sort()).toEqual(files.map(file=>file.name.split(".")[0]).sort());
  await filter.fill("ukjent");
  await expect(rows).toHaveCount(0);
  await filter.fill("karasjohka");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Kárášjohka");
  await expect(rows).toContainText("Uttrekk 15.01.2026");
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
  await rows.getByRole("button",{name:"Gå til"}).click();
  await expect(panel).toBeHidden();
  await expect(page.locator(".ref-status")).toContainText("5001");
  expect(calls).toEqual([]);
});

test("recover a saved library after a transient offline read error and confirm deletion of damaged entries", async ({page,context}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({width:320,height:760});
  await page.addInitScript(() => {
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function(...args) {
      if (this.name === "gc-personal-reference-areas" && sessionStorage.getItem("failArea") === args[1])
        throw new DOMException("Temporary synthetic failure", "UnknownError");
      return transaction.apply(this,args);
    };
  });
  await page.goto("/");
  const ready = () => page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await ready();
  await context.setOffline(true);
  const panel = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const library = panel.locator(".ref-library");
  const summary = library.locator(":scope > summary");
  const rows = library.locator("li");
  const button = (name:string) => library.getByRole("button",{name,exact:true});
  const layers = page.getByRole("button",{name:"Kartlag",exact:true});
  await layers.click();
  await summary.click();
  await library.locator(".ref-import summary").click();
  const file = {name:"Prøve.gcparcel",mimeType:"application/octet-stream",buffer:fixture().pack()};
  await library.locator("input[type=file]").setInputFiles([file,{...file,name:"Vest.gcparcel"}]);
  await expect(rows).toHaveCount(2);
  // Corrupt one manifest without touching the other entry. Fail the next
  // list on a cold offline start, before any successful count is available.
  await page.evaluate(() => new Promise<void>((resolve,reject) => {
    const request = indexedDB.open("gc-personal-reference-areas");
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("manifests","readwrite");
      const store = tx.objectStore("manifests");
      const get = store.getAll();
      get.onsuccess = () => store.put({...get.result.find(row => row.name === "Vest"),dates:null});
      tx.oncomplete = () => { db.close(); sessionStorage.setItem("failArea","readonly"); resolve(); };
      tx.onabort = reject;
    };
    request.onerror = reject;
  }));
  await page.reload();
  await ready();
  await layers.click();
  await expect(panel.getByRole("alert")).toContainText("Kunne ikke lese listen");
  await expect(summary).not.toContainText("(0)");
  await summary.click();
  await expect(library.getByRole("alert")).toContainText("Kunne ikke lese listen");
  await expect(library).not.toContainText(/Ingen lagrede|Frigjør plass|MiB/);
  await page.evaluate(() => sessionStorage.removeItem("failArea"));
  await button("Prøv igjen").click();
  await expect(summary).toContainText("(2)");
  await expect(rows).toHaveCount(2);
  await page.evaluate(() => sessionStorage.setItem("failArea","readonly"));
  await button("Gå til").click();
  await expect(library.getByRole("alert")).toContainText("Kunne ikke lese det lagrede kartet");
  await page.evaluate(() => sessionStorage.removeItem("failArea"));
  const confirm = library.locator(".gc-confirm");
  const options = library.getByRole("button",{name:"Valg for «Prøve»"});
  await options.click();
  for (const name of ["Slett","Slett skadet utsnitt"]) {
    await button(name).click();
    await expect(confirm.getByRole("button")).toHaveText(["Avbryt","Slett utsnitt"]);
    await expect(button("Avbryt")).toBeFocused();
    await button("Avbryt").click();
    await expect(button(name)).toBeFocused();
    if (name === "Slett") await options.click();
    await expect(rows).toHaveCount(2);
  }
  await page.evaluate(() => sessionStorage.setItem("failArea","readwrite"));
  await button("Slett skadet utsnitt").click();
  await button("Slett utsnitt").click();
  await expect(library.getByRole("alert")).toContainText("Kunne ikke slette utsnittet");
  await expect(rows).toHaveCount(2);
  await page.evaluate(() => sessionStorage.removeItem("failArea"));
  await button("Slett skadet utsnitt").click();
  await library.evaluate(node => {
    new MutationObserver(() => {
      if (node.querySelector('[role="status"]')?.textContent?.includes("Sletter utsnitt"))
        (window as any).sawDelete = {cancel:[...node.querySelectorAll("button")].some(b => b.textContent === "Avbryt")};
    }).observe(node,{childList:true,subtree:true,characterData:true});
  });
  await button("Slett utsnitt").click();
  await expect(summary).toContainText("(1)");
  await expect(rows).toContainText("Prøve");
  expect(await page.evaluate(() => (window as any).sawDelete)).toEqual({cancel:false});
  expect((await horizontalOverflow(page)).offenders).toEqual([]);
});
