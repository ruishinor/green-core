import {test as base,expect,type BrowserContext} from "@playwright/test";
import {createServer,request} from "node:http";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import type {AddressInfo} from "node:net";
const catalog=JSON.parse(readFileSync(new URL("../test-assets/basemap/county-e2e.json",import.meta.url),"utf8")) as {partSize:number;counties:{sha256:string;parts:string[]}[]};

// A county package downloaded as verified parts. The test catalog splits the
// committed Lillestrøm fixture into 1 MiB parts; this server hands them out.
const test=base.extend({
  context:async({playwright,browserName},use,info)=>{
    const profile=mkdtempSync(join(tmpdir(),"gc-county-profile-"));
    const {viewport,screen,deviceScaleFactor,isMobile,hasTouch,userAgent}=info.project.use;
    let context:BrowserContext|undefined;
    try{
      context=await playwright[browserName].launchPersistentContext(profile,{viewport,screen,deviceScaleFactor,isMobile,hasTouch,userAgent});
      await use(context);
    }finally{try{await context?.close();}finally{rmSync(profile,{recursive:true,force:true});}}
  },
});
test.skip(process.env.VITE_E2E_COUNTY!=="1","Dedicated county package build");
const county=catalog.counties[0]!;
const fixture=readFileSync(new URL("../apps/web/public/basemap/lillestrom.pmtiles",import.meta.url));
const CACHE=`gc-basemap-parts-v1-${county.sha256}`;
const ACTION=/^Testfylke · 4,62 MB$/;

test("county package downloads in verified parts, resumes, renders and survives offline restart",async({page,context})=>{
  test.setTimeout(120000);
  const requests=new Map<number,number>();
  let corruptPart:number|null=2,deny=false;
  const server=createServer((req,res)=>{
    const path=new URL(req.url??"/","http://localhost").pathname;
    const part=path.match(new RegExp(`^/e2e-county/${county.sha256}/(\\d{3})\\.part$`));
    if(part){
      const index=Number(part[1]);
      requests.set(index,(requests.get(index)??0)+1);
      const start=index*catalog.partSize,body=Buffer.from(fixture.subarray(start,Math.min(start+catalog.partSize,fixture.length)));
      if(deny){res.writeHead(503);res.end();return;}
      if(index===corruptPart)body[0]^=0xff;
      res.writeHead(200,{"content-type":"application/octet-stream","content-length":body.length});res.end(body);return;
    }
    const proxy=request(new URL(req.url??"/","http://localhost:4173"),{method:req.method,headers:{...req.headers,host:"localhost:4173"}},upstream=>{res.writeHead(upstream.statusCode??502,upstream.headers);upstream.pipe(res);});
    proxy.on("error",()=>{if(!res.headersSent)res.writeHead(502);res.end();});
    req.pipe(proxy);
  });
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+(server.address() as AddressInfo).port;
  const cachedParts=()=>page.evaluate(async([name,sha,count])=>{
    const cache=await caches.open(name as string),out:number[]=[];
    for(let i=0;i<(count as number);i++)if(await cache.match(`${location.origin}/e2e-county/${sha}/${String(i).padStart(3,"0")}.part`))out.push(i);
    return out;
  },[CACHE,county.sha256,county.parts.length]);
  const countyRendered=()=>page.evaluate(()=>{
    const map=(window as any).__gc.core.map;
    return String(map.getSource("protomaps")?.serialize().url).endsWith("/basemap/county/testfylke.pmtiles")&&map.isSourceLoaded("protomaps")
      &&map.queryRenderedFeatures().some((f:any)=>f.source==="protomaps"&&["roads","places","buildings"].includes(f.sourceLayer));
  });
  try{
    await page.goto(origin);
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    const trigger=page.getByRole("button",{name:"Kartlag",exact:true});
    const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
    expect(requests.size).toBe(0);
    // A wrong part fails the download; parts verified before it are kept.
    const detailUrl=()=>page.evaluate(()=>String((window as any).__gc.core.map.getSource("protomaps")?.serialize().url));
    await trigger.click();
    await dialog.getByText("Last ned kart",{exact:true}).click();
    await dialog.getByRole("button",{name:ACTION}).click();
    await expect(dialog.locator("[data-regional-state]")).toHaveAttribute("data-regional-state","failed");
    expect(await cachedParts()).toEqual([0,1]);
    expect(await detailUrl()).toContain("/basemap/lillestrom.pmtiles");
    // Retrying fetches only the missing parts.
    corruptPart=null;
    await dialog.getByRole("button",{name:ACTION}).click();
    await expect(dialog.getByRole("button",{name:ACTION})).toHaveAttribute("aria-pressed","true",{timeout:30000});
    expect(await cachedParts()).toEqual([0,1,2,3,4]);
    expect([...requests.entries()].sort()).toEqual([[0,1],[1,1],[2,2],[3,1],[4,1]]);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect.poll(countyRendered,{timeout:20000}).toBe(true);
    // The overview export reads the same verified parts.
    const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
    await nav.getByRole("tab",{name:"Liste",exact:true}).click();
    await page.getByText("Legg til med koordinater",{exact:true}).click();
    await page.getByRole("button",{name:"Legg til punkt med koordinater"}).click();
    const point=page.getByRole("dialog",{name:"Legg til punkt med koordinater"});
    await point.getByLabel("Breddegrad (WGS84)").fill("59.95");
    await point.getByLabel("Lengdegrad (WGS84)").fill("11.05");
    await point.getByRole("button",{name:"Lagre",exact:true}).click();
    await page.getByRole("region",{name:"Valgt element"}).getByRole("button",{name:"Lukk",exact:true}).click();
    await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
    const pending=page.waitForEvent("download");
    await page.getByRole("button",{name:"Last ned",exact:true}).click();await page.getByRole("menuitem",{name:"Oversikt med kart (.html)"}).click();
    const brief=await readFile((await (await pending).path())!,"utf8");
    expect(brief).toContain('class="brief-basemap"');
    await nav.getByRole("tab",{name:"Kart",exact:true}).click();
    // Offline restart restores the chosen county without any network request.
    const before=[...requests.values()].reduce((a,b)=>a+b,0);
    deny=true;await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await expect.poll(countyRendered,{timeout:20000}).toBe(true);
    expect([...requests.values()].reduce((a,b)=>a+b,0)).toBe(before);
    // A lost part is reported on restart, never repaired implicitly.
    await page.evaluate(async([name,sha])=>{await (await caches.open(name as string)).delete(`${location.origin}/e2e-county/${sha}/003.part`);},[CACHE,county.sha256]);
    await page.reload();
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await expect(page.getByText("Det lagrede kartet over Testfylke mangler. Velg det på nytt når du har nett.")).toBeVisible({timeout:20000});
    expect([...requests.values()].reduce((a,b)=>a+b,0)).toBe(before);
  }finally{
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});
