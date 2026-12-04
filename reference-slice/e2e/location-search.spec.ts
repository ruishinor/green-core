import {test,expect} from "@playwright/test";
// Provider routing only; real worker/cache lifecycle remains covered elsewhere.
test.use({ serviceWorkers: "block" });
test("one search box finds addresses and places together, works with the keyboard and handles provider failure",async({page,context})=>{
  const requests:URL[]=[];let failAddress=true,failPlace=false;
  const headers={"Access-Control-Allow-Origin":"*"};
  await context.route("https://api.kartverket.no/stedsnavn/v1/**",async route=>{
    requests.push(new URL(route.request().url()));
    await route.fulfill(failPlace?{status:503,headers,body:"Unavailable"}:{status:200,headers,json:{navn:[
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
  // One search bar on the map, as in Google Maps; no kind selector (handbook C-07).
  const bar=page.getByRole("search");
  const field=bar.getByRole("combobox",{name:"Søk sted eller adresse"});
  await expect(bar.getByRole("combobox")).toHaveCount(1);
  await field.fill("Ås");
  await page.waitForTimeout(400);
  expect(requests).toHaveLength(0); // suggestions start at three characters
  await field.press("Enter");
  // The address service fails; place names still show, with a note that some are missing.
  await expect(bar.getByRole("option",{name:/^Ås.*Sted · Kommune A$/})).toBeVisible();
  await expect(bar.getByText("Noen treff kunne ikke hentes.")).toBeVisible();
  await expect(field).toHaveAttribute("aria-expanded","true");
  await bar.getByRole("option",{name:/^Ås.*Sted · Kommune B$/}).click();
  await expect(field).toHaveValue("Ås, Kommune B");
  await expect(field).toHaveAttribute("aria-expanded","false");
  expect(requests.map(u=>u.hostname).sort()).toEqual(["api.kartverket.no","ws.geonorge.no"]);
  expect(requests.every(u=>u.searchParams.get("sok")==="Ås"&&u.searchParams.get("treffPerSide")==="5")).toBe(true);
  expect(await page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11,61]);
  await expect(page.getByRole("link",{name:"© Kartverket",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);

  // Suggestions follow typing; addresses come first; arrows and Enter choose.
  failAddress=false;
  await field.fill("Testgata 1");
  await expect(bar.getByRole("option")).toHaveCount(3);
  await expect(bar.getByRole("option").first()).toHaveAccessibleName(/^Testgata 1.*Adresse · Testkommune$/);
  await field.press("ArrowDown");
  await expect(bar.getByRole("option").first()).toHaveAttribute("aria-selected","true");
  await expect(field).toHaveAttribute("aria-activedescendant",await bar.getByRole("option").first().getAttribute("id") as string);
  await field.press("Enter");
  await expect(field).toHaveValue("Testgata 1, Testkommune");
  const center=await page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray());
  expect(center[0]).toBeCloseTo(5.3,5);expect(center[1]).toBeCloseTo(60.4,5);
  expect(requests).toHaveLength(4);

  // Escape closes the list, then clears the text.
  await field.fill("Testgata 1");
  await expect(bar.getByRole("option")).toHaveCount(3);
  await field.press("Escape");
  await expect(field).toHaveAttribute("aria-expanded","false");
  await field.press("Escape");
  await expect(field).toHaveValue("Testgata 1, Testkommune");

  // Both services failing is an error the person can see.
  failAddress=true;failPlace=true;
  await field.fill("Feilgata");
  await expect(bar.getByRole("status")).toContainText("Kunne ikke hente treff");
  await field.press("Escape");
  const sent=requests.length;

  // Without network the box stays usable, says what is missing, and coordinates still work.
  await context.setOffline(true);
  await expect(field).toBeEnabled();
  await field.fill("Oslo");
  await expect(bar.getByRole("status")).toHaveText("Adressesøk trenger nett. Du kan søke med koordinater.");
  await field.fill("90 11.05");
  await expect(bar.getByRole("option")).toHaveCount(0);
  await field.fill("59,95 11,05");
  await bar.getByRole("option",{name:/59\.95000, 11\.05000/}).click();
  expect(requests).toHaveLength(sent);
  await expect.poll(()=>page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11.05,59.95]);
  await context.setOffline(false);
  expect(requests.every(u=>u.searchParams.get("utkoordsys")==="4326")).toBe(true);
  expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);
});

test("debounced address suggestions never replace a newer search with a stale response",async({page,context})=>{
  const requests:string[]=[];
  let releaseFirst!:()=>void;
  const held=new Promise<void>(resolve=>{releaseFirst=resolve;});
  let firstFinished!:()=>void;
  const finished=new Promise<void>(resolve=>{firstFinished=resolve;});
  await context.route("https://api.kartverket.no/stedsnavn/v1/**",route=>route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},json:{navn:[]}}));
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
    const dialog=page.getByRole("search");
    const field=dialog.getByRole("combobox");
    await field.fill("Gamle");
    await expect.poll(()=>requests.slice()).toEqual(["Gamle*"]);
    await field.fill("Nyga");
    await expect(dialog.getByRole("option",{name:/^Nygata 1.*Adresse · Testkommune$/})).toBeVisible();
    releaseFirst();
    await finished;
    await expect(dialog.getByRole("option",{name:/Gamlegata/})).toHaveCount(0);
    await expect(dialog.getByRole("option",{name:/Nygata/})).toBeVisible();
    expect(requests).toEqual(["Gamle*","Nyga*"]);
    expect(await page.evaluate(()=>(window as any).__gc.db.items.count())).toBe(0);
  }finally{releaseFirst();}
});
