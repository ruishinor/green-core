import {test,expect} from "@playwright/test";
// Provider routing only; real worker/cache lifecycle remains covered elsewhere.
test.use({ serviceWorkers: "block" });
test("explicit location search distinguishes names, focuses map and handles provider failure",async({page,context})=>{
  const requests:URL[]=[];let failAddress=true;
  const headers={"Access-Control-Allow-Origin":"*"};
  await context.route("https://api.kartverket.no/stedsnavn/v1/**",async route=>{
    requests.push(new URL(route.request().url()));
    await route.fulfill({status:200,headers,json:{navn:[
      {skrivemåte:"Ås",kommuner:[{kommunenavn:"Kommune A"}],representasjonspunkt:{koordsys:4326,øst:10,nord:60}},
      {skrivemåte:"Ås",kommuner:[{kommunenavn:"Kommune B"}],representasjonspunkt:{koordsys:4326,øst:11,nord:61}}
    ]}});
  });
  await context.route("https://ws.geonorge.no/adresser/v1/**",async route=>{
    requests.push(new URL(route.request().url()));
    await route.fulfill(failAddress?{status:503,headers,body:"Unavailable"}:{status:200,headers,json:{adresser:[{adressetekst:"Testgata 1",kommunenavn:"Testkommune",representasjonspunkt:{epsg:"4326",lon:5.3,lat:60.4}}]}});
  });
  // The distinct nationwide-map exercise checks raster rendering. This
  // exercise intentionally refuses external tile requests after navigation.
  await context.route("https://cache.kartverket.no/**",route=>route.abort());
  await page.goto("/");
  await page.waitForFunction(()=>(window as any).__gc?.ready===true);
  const open=page.getByRole("button",{name:"Søk sted eller adresse"});
  const dialog=page.getByRole("dialog",{name:"Søk sted eller adresse"});
  await open.click();
  const field=dialog.getByRole("searchbox",{name:"Stedsnavn eller adresse"});
  await expect(dialog.getByLabel("Søk etter",{exact:true})).toHaveValue("address");
  await dialog.getByLabel("Søk etter",{exact:true}).selectOption("place");
  await field.fill("Ås");
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button",{name:"Søk",exact:true}).click();
  await expect(dialog.getByRole("button",{name:"Vis på Norgeskart: Ås · Kommune A"})).toBeVisible();
  await dialog.getByRole("button",{name:"Vis på Norgeskart: Ås · Kommune B"}).click();
  await expect(dialog).not.toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get("sok")).toBe("Ås");
  expect(requests[0].searchParams.get("side")).toBe("1");
  expect(await page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11,61]);
  await expect(page.getByRole("link",{name:"© Kartverket",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);
  await open.click();
  await dialog.getByLabel("Søk etter",{exact:true}).selectOption("address");
  await field.fill("Testgata 1");
  // Suggestions follow user input without an explicit submit.
  await expect(dialog.getByRole("alert")).toContainText("Kunne ikke hente treff");
  failAddress=false;
  await dialog.getByRole("button",{name:"Søk",exact:true}).click();
  await dialog.getByRole("button",{name:"Vis på Norgeskart: Testgata 1 · Testkommune"}).click();
  await expect(dialog).not.toBeVisible();
  const center=await page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray());
  expect(center[0]).toBeCloseTo(5.3,5);expect(center[1]).toBeCloseTo(60.4,5);
  expect(requests).toHaveLength(3);
  expect(requests[2].searchParams.get("side")).toBe("0");
  await context.setOffline(true);
  await open.click();
  await expect(dialog.getByRole("searchbox")).toBeDisabled();
  await expect(dialog.getByLabel("Breddegrad (WGS84)")).not.toBeVisible();
  await dialog.getByText("Søk med koordinater",{exact:true}).click();
  await dialog.getByLabel("Breddegrad (WGS84)").fill("90");
  await dialog.getByLabel("Lengdegrad (WGS84)").fill("11.05");
  await dialog.getByRole("button",{name:"Vis på kart",exact:true}).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Breddegrad (WGS84)").fill("59,95");
  await dialog.getByRole("button",{name:"Vis på kart",exact:true}).click();
  await expect(dialog).not.toBeVisible();
  expect(requests).toHaveLength(3);
  await expect.poll(()=>page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11.05,59.95]);
  await context.setOffline(false);
  expect(requests.every(u=>u.searchParams.get("treffPerSide")==="10"&&u.searchParams.get("utkoordsys")==="4326")).toBe(true);
  expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);
});

test("debounced address suggestions never replace a newer search with a stale response",async({page,context})=>{
  const requests:string[]=[];
  let releaseFirst!:()=>void;
  const held=new Promise<void>(resolve=>{releaseFirst=resolve;});
  let firstFinished!:()=>void;
  const finished=new Promise<void>(resolve=>{firstFinished=resolve;});
  await context.route("https://ws.geonorge.no/adresser/v1/**",async route=>{
    const phrase=new URL(route.request().url()).searchParams.get("sok")??"";
    requests.push(phrase);
    const first=phrase==="Gamle*";
    if(first)await held;
    try {
      await route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},json:{adresser:[{
        adressetekst:first?"Gamlegata 1":"Nygata 1",kommunenavn:"Testkommune",
        representasjonspunkt:{epsg:4326,lon:11.05,lat:59.95}
      }]}});
    }catch(error){if(!first)throw error;}
    finally{if(first)firstFinished();}
  });
  try{
    await page.goto("/");
    await page.waitForFunction(()=>(window as any).__gc?.ready===true);
    await page.getByRole("button",{name:"Søk sted eller adresse"}).click();
    const dialog=page.getByRole("dialog",{name:"Søk sted eller adresse"});
    const field=dialog.getByRole("searchbox");
    await field.fill("Gamle");
    await expect.poll(()=>requests.slice()).toEqual(["Gamle*"]);
    await field.fill("Nyga");
    await expect(dialog.getByRole("button",{name:"Vis på Norgeskart: Nygata 1 · Testkommune"})).toBeVisible();
    releaseFirst();
    await finished;
    await expect(dialog.getByRole("button",{name:/Gamlegata/})).toHaveCount(0);
    await expect(dialog.getByRole("button",{name:/Nygata/})).toBeVisible();
    expect(requests).toEqual(["Gamle*","Nyga*"]);
    expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);
  }finally{releaseFirst();}
});
