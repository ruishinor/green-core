import {test as base,expect,type BrowserContext} from "@playwright/test";
import {createServer,request} from "node:http";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import type {AddressInfo} from "node:net";

// The actual independently verified Bergen archive is staged only for this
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
    const trigger=page.getByRole("button",{name:"Velg kartgrunnlag"});
    const dialog=page.getByRole("dialog",{name:"Velg kartgrunnlag"});
    const rows=()=>page.evaluate(async()=>({items:await (window as any).__gc.db.items.toArray(),outbox:await (window as any).__gc.db.outbox.toArray()}));
    const fixtureReady=()=>page.evaluate(async()=>{
      const key="gc-basemaps-v2-c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9";
      return !!await (await caches.open(key)).match(location.origin+"/basemap/lillestrom.pmtiles");
    });
    const before=await rows();
    expect(bergenRequests).toBe(0);
    await trigger.click();
    await dialog.getByRole("button",{name:"Last ned eller vis Bergen (test)"}).click();
    await expect(dialog.locator("[data-regional-state]")).toHaveAttribute("data-regional-state","failed");
    expect(bergenRequests).toBe(1);
    expect(await fixtureReady()).toBe(true);
    await expect(trigger).toContainText("Lokalt kart");
    corrupt=false;
    await dialog.getByRole("button",{name:"Last ned eller vis Bergen (test)"}).click();
    await expect(dialog).toHaveCount(0,{timeout:30000});
    await expect(trigger).toContainText("Bergen (testkart)");
    await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,3);
    await expect.poll(()=>page.evaluate(()=>{
      const map=(window as any).__gc.core.map;
      return map.isSourceLoaded("protomaps")&&map.queryRenderedFeatures().some((f:any)=>f.source==="protomaps"&&["roads","places","buildings"].includes(f.sourceLayer));
    }),{timeout:20000}).toBe(true);
    const packDigest=()=>page.evaluate(async()=>{
      const cache=await caches.open("gc-basemaps-v2-d157a026b77a47555a2dc4582c886e0f009403cebcee8585ddbba12d5fc2b3ce");
      const res=await cache.match(location.origin+"/basemap/bergen-detail.pmtiles");
      if(!res)return null;
      const bytes=await res.arrayBuffer();
      return {size:bytes.byteLength,sha:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("")};
    });
    expect(await packDigest()).toEqual({size:3721423,sha:"d157a026b77a47555a2dc4582c886e0f009403cebcee8585ddbba12d5fc2b3ce"});
    const requested=bergenRequests;
    denyRegional=true;await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    await trigger.click();
    await dialog.getByRole("button",{name:"Last ned eller vis Bergen (test)"}).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toContainText("Bergen (testkart)");
    await expect.poll(()=>page.evaluate(()=>{
      const map=(window as any).__gc.core.map;
      return map.isSourceLoaded("protomaps")&&map.queryRenderedFeatures().some((f:any)=>f.source==="protomaps"&&["roads","places","buildings"].includes(f.sourceLayer));
    }),{timeout:20000}).toBe(true);
    expect(bergenRequests).toBe(requested);
    expect(await rows()).toEqual(before);
    expect(await fixtureReady()).toBe(true);
    await trigger.click();
    await dialog.getByRole("button",{name:"Vis Lillestrøm uten nett"}).click();
    await expect(dialog).toHaveCount(0);
    await page.evaluate(async()=>{await caches.delete("gc-basemaps-v2-d157a026b77a47555a2dc4582c886e0f009403cebcee8585ddbba12d5fc2b3ce");});
    await trigger.click();
    await dialog.getByRole("button",{name:"Last ned eller vis Bergen (test)"}).click();
    await expect(dialog.locator("[data-regional-state]")).toHaveAttribute("data-regional-state","failed");
    expect(bergenRequests).toBe(requested);
    expect(await fixtureReady()).toBe(true);
    expect(await rows()).toEqual(before);
  }finally{
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});
