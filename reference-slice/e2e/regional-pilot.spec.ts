import {test as base,expect,type BrowserContext} from "@playwright/test";
import {createServer,request} from "node:http";
import {mkdtempSync,rmSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import type {AddressInfo} from "node:net";

// The explicitly measured and hash-verified Bergen archive is staged only for this
// dedicated test build; ordinary full suites do not download that archive.
const test=base.extend({
  context:async({playwright,browserName},use,info)=>{
    const profile=mkdtempSync(join(tmpdir(),"gc-regional-profile-"));
    const {viewport,screen,deviceScaleFactor,isMobile,hasTouch,userAgent}=info.project.use;
    let context:BrowserContext|undefined;
    try{
      context=await playwright[browserName].launchPersistentContext(profile,{viewport,screen,deviceScaleFactor,isMobile,hasTouch,userAgent});
      await use(context);
    }finally{try{await context?.close();}finally{rmSync(profile,{recursive:true,force:true});}}
  },
});
test.skip(process.env.VITE_E2E_REGIONAL!=="1","Dedicated staged regional acquisition exercise");
test("explicit verified second region survives offline restart and rejects missing or wrong package",async({page,context})=>{
  test.setTimeout(120000);
  let corrupt=true,bergenRequests=0,denyRegional=false;
  const server=createServer((req,res)=>{
    const path=new URL(req.url??"/","http://localhost").pathname;
    if(path==="/basemap/bergen-detail.pmtiles"){
      bergenRequests++;
      if(denyRegional||corrupt){const body=Buffer.from("invalid regional bytes");res.writeHead(denyRegional?503:200,{"content-type":"application/octet-stream","content-length":body.length});res.end(body);return;}
    }
    const proxy=request(new URL(req.url??"/","http://localhost:4173"),{method:req.method,headers:{...req.headers,host:"localhost:4173"}},upstream=>{res.writeHead(upstream.statusCode??502,upstream.headers);upstream.pipe(res);});
    proxy.on("error",()=>{if(!res.headersSent)res.writeHead(502);res.end();});
    req.pipe(proxy);
  });
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+(server.address() as AddressInfo).port;
  try{
    await page.goto(origin);
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
    const trigger=page.getByRole("button",{name:"Kartlag",exact:true});
    const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
    const rows=()=>page.evaluate(async()=>({items:await (window as any).__gc.db.items.toArray(),outbox:await (window as any).__gc.db.outbox.toArray()}));
    const fixtureReady=()=>page.evaluate(async()=>{
      const key="gc-basemaps-v2-c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9";
      return !!await (await caches.open(key)).match(location.origin+"/basemap/lillestrom.pmtiles");
    });
    // Preserve an actual committed item and outbox entry, not an empty workspace.
    const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
    await nav.getByRole("tab",{name:"Liste",exact:true}).click();
    await page.getByText("Legg til med koordinater",{exact:true}).click();
    await page.getByRole("button",{name:"Legg til punkt med koordinater"}).click();
    const point=page.getByRole("dialog",{name:"Legg til punkt med koordinater"});
    await point.getByLabel("Breddegrad (WGS84)").fill("59.95");
    await point.getByLabel("Lengdegrad (WGS84)").fill("11.05");
    await point.getByRole("button",{name:"Lagre",exact:true}).click();
    await expect(page.getByRole("region",{name:"Valgt element"})).toBeVisible();
    await page.getByRole("region",{name:"Valgt element"}).getByRole("button",{name:"Lukk",exact:true}).click();
    await nav.getByRole("tab",{name:"Kart",exact:true}).click();
    const before=await rows();
    expect(before.items).toHaveLength(1);
    expect(before.items[0].geometry).toEqual({type:"Point",coordinates:[11.05,59.95]});
    expect(before.outbox).toHaveLength(1);
    expect(bergenRequests).toBe(0);
    const BERGEN={name:"Bergen sentrum · 3,72 MB",exact:true};
    const detailUrl=()=>page.evaluate(()=>String((window as any).__gc.core.map.getSource("protomaps")?.serialize().url));
    await trigger.click();
    await dialog.getByText("Last ned kart",{exact:true}).click();
    await dialog.getByRole("button",BERGEN).click();
    await expect(dialog.locator("[data-regional-state]")).toHaveAttribute("data-regional-state","failed");
    expect(bergenRequests).toBe(1);
    expect(await fixtureReady()).toBe(true);
    expect(await detailUrl()).toContain("/basemap/lillestrom.pmtiles");
    corrupt=false;
    await dialog.getByRole("button",BERGEN).click();
    await expect(dialog.getByRole("button",BERGEN)).toHaveAttribute("aria-pressed","true",{timeout:30000});
    expect(await detailUrl()).toContain("/basemap/bergen-detail.pmtiles");
    await page.keyboard.press("Escape");
    // A download does not move the map; Home goes to the downloaded area.
    await page.getByRole("button",{name:"Tilbakestill kartvisning"}).click();
    await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,3);
    await expect.poll(()=>page.evaluate(()=>{
      const map=(window as any).__gc.core.map;
      return map.isSourceLoaded("protomaps")&&map.queryRenderedFeatures().some((f:any)=>f.source==="protomaps"&&["roads","places","buildings"].includes(f.sourceLayer));
    }),{timeout:20000}).toBe(true);
    // Reset follows the active verified region, not the initial local fixture.
    await page.evaluate(()=> (window as any).__gc.core.map.jumpTo({center:[5.30,60.40],zoom:12}));
    await page.getByRole("button",{name:"Tilbakestill kartvisning"}).click();
    await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,4);
    await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lat)).toBeCloseTo(60.393,4);
    expect(await rows()).toEqual(before);
    const packDigest=()=>page.evaluate(async()=>{
      const cache=await caches.open("gc-basemaps-v2-a962386b4e58e45852b848ad3367cf79a89be217ceb3a5bd43f47f6a1391d0fa");
      const res=await cache.match(location.origin+"/basemap/bergen-detail.pmtiles");
      if(!res)return null;
      const bytes=await res.arrayBuffer();
      return {size:bytes.byteLength,sha:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("")};
    });
    expect(await packDigest()).toEqual({size:3722900,sha:"a962386b4e58e45852b848ad3367cf79a89be217ceb3a5bd43f47f6a1391d0fa"});
    const requested=bergenRequests;
    denyRegional=true;await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    // Offline, the downloaded area opens again from storage without a request.
    await trigger.click();
    await dialog.getByText("Last ned kart",{exact:true}).click();
    await dialog.getByRole("button",BERGEN).click();
    await expect(dialog.getByRole("button",BERGEN)).toHaveAttribute("aria-pressed","true");
    expect(await detailUrl()).toContain("/basemap/bergen-detail.pmtiles");
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:"Tilbakestill kartvisning"}).click();
    await expect.poll(()=>page.evaluate(()=>{
      const map=(window as any).__gc.core.map;
      return map.isSourceLoaded("protomaps")&&map.queryRenderedFeatures().some((f:any)=>f.source==="protomaps"&&["roads","places","buildings"].includes(f.sourceLayer));
    }),{timeout:20000}).toBe(true);
    expect(bergenRequests).toBe(requested);
    expect(await rows()).toEqual(before);
    expect(await fixtureReady()).toBe(true);
    // Offline export of the selected second region must not silently use the fixture.
    const exportMap=async()=>{
      await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
      const pending=page.waitForEvent("download");
      await page.getByRole("button",{name:"Last ned",exact:true}).click();await page.getByRole("menuitem",{name:"Oversikt med kart (.html)"}).click();
      const file=await pending;
      return readFile((await file.path())!,"utf8");
    };
    const outside=await exportMap();
    expect(outside).not.toContain('class="brief-basemap"');
    expect(outside).toContain("Det lagrede kartet kunne ikke tas med");
    expect(await rows()).toEqual(before);
    // Deliberate coordinate edit creates a record inside the selected second region.
    await nav.getByRole("tab",{name:"Liste",exact:true}).click();
    await page.getByRole("region",{name:"Liste"}).getByRole("button",{name:/Punkt uten navn/}).click();
    const editor=page.getByRole("region",{name:"Valgt element"});
    await editor.getByRole("button",{name:"Endre punktets koordinater"}).click();
    const correction=page.getByRole("dialog",{name:"Endre punktets koordinater"});
    await correction.getByLabel("Breddegrad (WGS84)").fill("60.393");
    await correction.getByLabel("Lengdegrad (WGS84)").fill("5.3221");
    await correction.getByRole("button",{name:"Lagre",exact:true}).click();
    await expect(correction).toHaveCount(0);
    await editor.getByRole("button",{name:"Lukk",exact:true}).click();
    const afterEdit=await rows();
    expect(afterEdit.items[0]).toMatchObject({id:before.items[0].id,geometry:{type:"Point",coordinates:[5.3221,60.393]}});
    const inside=await exportMap();
    expect(inside).toContain('class="brief-basemap"');
    expect(inside).toContain("20261209");
    const rendered=await context.newPage();
    await rendered.setContent(inside);
    expect(await rendered.locator("img.brief-basemap").evaluate(async (img:HTMLImageElement)=>{await img.decode();return [img.naturalWidth,img.naturalHeight];})).toEqual([800,500]);
    await rendered.close();
    expect(await rows()).toEqual(afterEdit);
    expect(bergenRequests).toBe(requested);
    await nav.getByRole("tab",{name:"Kart",exact:true}).click();
    await page.evaluate(async()=>{await caches.delete("gc-basemaps-v2-a962386b4e58e45852b848ad3367cf79a89be217ceb3a5bd43f47f6a1391d0fa");});
    await trigger.click();
    await dialog.getByText("Last ned kart",{exact:true}).click();
    await dialog.getByRole("button",BERGEN).click();
    await expect(dialog.locator("[data-regional-state]")).toHaveAttribute("data-regional-state","failed");
    expect(bergenRequests).toBe(requested);
    expect(await fixtureReady()).toBe(true);
    expect(await rows()).toEqual(afterEdit);
  }finally{
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});
