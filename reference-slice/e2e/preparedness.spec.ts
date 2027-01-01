import {test,expect} from "@playwright/test";
test("private places and contacts are editable, exercise records stay separate and preview toggles do not copy items",async({page})=>{
 const ready=()=>page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 // G2: private places and contacts are in Resources only.
 const plan=page.getByRole("region",{name:"Ressurser"});
 const open=async()=>{await nav.getByRole("tab",{name:"Ressurser",exact:true}).click();await expect(plan.getByRole("heading",{name:"Private steder og kontakter"})).toBeVisible();};
 const addPlace=async(name:string)=>{await plan.getByRole("button",{name:"Legg til privat sted eller kontakt"}).click();await plan.getByLabel("Kort navn").fill(name);await expect(plan.getByLabel("Lengdegrad (WGS84)")).not.toBeVisible();await plan.getByText("Søk med koordinater",{exact:true}).click();await plan.getByLabel("Lengdegrad (WGS84)").fill("11.05");await plan.getByLabel("Breddegrad (WGS84)").fill("59.95");await plan.getByRole("button",{name:"Lagre",exact:true}).click();await expect(plan.getByText(name,{exact:true})).toBeVisible();};
 const focusPlace=async(name:string,source:string)=>{
  await page.waitForFunction(()=> (window as any).__gc?.ready===true);
  const row=plan.locator("li").filter({hasText:name});
  await row.getByRole("button",{name:"Vis på kart",exact:true}).click();
  await expect(nav.getByRole("tab",{name:"Kart",exact:true})).toHaveAttribute("aria-selected","true");
  await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(11.05,4);
  await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lat)).toBeCloseTo(59.95,4);
  await expect.poll(()=>page.evaluate((id)=>{
   const map=(window as any).__gc.core.map;
   const layer=id+"-point";
   return !!map.getLayer(layer)&&map.queryRenderedFeatures({layers:[layer]}).some((feature:any)=>
    feature.properties.kind==="place"&&Object.keys(feature.properties).length===1);
  },source),{timeout:15000}).toBe(true);
  expect(await page.evaluate(async()=>({items:await (window as any).__gcWorkspace.db.items.count(),outbox:await (window as any).__gcWorkspace.db.outbox.count()}))).toEqual({items:0,outbox:0});
 };
 await page.goto("/");await ready();
 await page.getByRole("button",{name:"Kartlag",exact:true}).click();
 const firstLayers=page.getByRole("dialog",{name:"Kartlag",exact:true});
 await firstLayers.getByRole("button",{name:"Vis i kartet",exact:true}).click();
 await expect(firstLayers.getByRole("checkbox",{name:"Private steder"})).toBeVisible();
 expect(await page.evaluate(async()=>(await indexedDB.databases()).some(db=>db.name?.includes("exercise")))).toBe(false);
 await expect(firstLayers.getByRole("checkbox",{name:"Øvingsdata"})).toHaveCount(0);
 await page.keyboard.press("Escape");
 await open();await addPlace("Privat møtested");
 await plan.getByRole("button",{name:"Legg til privat sted eller kontakt"}).click();
 await plan.getByLabel("Type",{exact:true}).selectOption("contact");
 await plan.getByLabel("Kort navn").fill("Fiktiv kontakt");
 await plan.getByLabel("Avtalt kontaktmåte (valgfritt)").fill("Avtalt møte");
 await plan.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(plan.getByText("Fiktiv kontakt",{exact:true})).toBeVisible();
 await expect(plan.locator("li").filter({hasText:"Fiktiv kontakt"}).getByRole("button",{name:"Vis på kart",exact:true})).toHaveCount(0);
 await focusPlace("Privat møtested","gc-private-places");
 await expect(page.getByText(/Private steder i blå ringer/)).toBeVisible();
 await page.goto("/?gc-workspace=exercise");await ready();await open();
 await expect(plan.getByText("Privat møtested",{exact:true})).toHaveCount(0);
 await addPlace("Øvingsmøtested");
 await focusPlace("Øvingsmøtested","gc-exercise-preview");
 await expect(page.getByText(/Private steder i blå ringer/)).toHaveCount(0);
 await page.goto("/");await ready();await open();
 await expect(plan.getByText("Privat møtested",{exact:true})).toBeVisible();
 await expect(plan.getByText("Øvingsmøtested",{exact:true})).toHaveCount(0);
 const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
 expect(await rows()).toHaveLength(0);
 await nav.getByRole("tab",{name:"Kart",exact:true}).click();
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 const toggle=async(name:string,visible:boolean)=>{
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
  await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).click();
  await dialog.getByRole("checkbox",{name,exact:true}).setChecked(visible);
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
 };
 await toggle("Private steder",true);await expect(page.getByText(/Private steder i blå ringer/)).toBeVisible();
 await toggle("Øvingsdata",true);await expect(page.getByText(/ØVELSE i lilla/)).toBeVisible();
 expect(await rows()).toHaveLength(0);
 await toggle("Øvingsdata",false);await expect(page.getByText(/ØVELSE i lilla/)).toHaveCount(0);
 await toggle("Private steder",false);await expect(page.getByText(/Private steder i blå ringer/)).toHaveCount(0);
 await open();
 const li=plan.locator("li").filter({hasText:"Privat møtested"});
 await li.getByRole("button",{name:"Rediger",exact:true}).click();
 await plan.getByLabel("Kort navn").fill("Nytt møtested");await plan.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(plan.getByText("Nytt møtested",{exact:true})).toBeVisible();
 const updated=plan.locator("li").filter({hasText:"Nytt møtested"});
 await updated.getByRole("button",{name:"Slett",exact:true}).click();
 await updated.getByRole("button",{name:"Bekreft sletting",exact:true}).click();
 await expect(plan.getByText("Nytt møtested",{exact:true})).toHaveCount(0);
});

// Provider interception only: the existing map/cache tests retain real workers.
test.describe("preparedness address provider fixture",()=>{
 test.use({serviceWorkers:"block"});
 test("preparedness address choice remains a local unsaved draft until Save",async({page,context})=>{
 const queries:string[]=[];
 await context.route("https://api.kartverket.no/stedsnavn/v1/**",route=>route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},json:{navn:[]}}));
 await context.route("https://ws.geonorge.no/adresser/v1/**",async route=>{
  queries.push(new URL(route.request().url()).searchParams.get("sok")??"");
  await route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},json:{adresser:[{adressetekst:"Testgata 1",kommunenavn:"Testkommune",representasjonspunkt:{epsg:4326,lon:11.05,lat:59.95}}]}});
 });
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 // The private group lives in Resources only (G2); Plan has no second entry to it.
 await page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("tab",{name:"Plan",exact:true}).click();
 await expect(page.getByRole("region",{name:"Plan"}).getByRole("button",{name:"Beredskapssteder og kontaktpersoner"})).toHaveCount(0);
 await page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("tab",{name:"Ressurser",exact:true}).click();
 await expect(page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("tab",{name:"Ressurser"})).toHaveAttribute("aria-selected","true");
 const panel=page.locator(".preparedness-panel");
 const add=panel.getByRole("button",{name:"Legg til privat sted eller kontakt"});
 await expect(add).toBeInViewport({ratio:1});
 await add.click();
 const editor=panel.getByRole("dialog",{name:"Legg til privat sted eller kontakt"});
 await expect(editor.getByRole("button",{name:"Lagre",exact:true})).toBeInViewport({ratio:1});
 await panel.getByLabel("Kort navn").fill("Møteplass");
 await page.keyboard.press("Escape");
 await expect(panel.getByRole("alertdialog").getByRole("button",{name:"Fortsett å redigere"})).toBeFocused();
 await page.keyboard.press("Escape");
 await expect(panel.getByRole("alertdialog")).toHaveCount(0);
 await expect(panel.getByLabel("Kort navn")).toHaveValue("Møteplass");
 await expect(panel.getByLabel("Lengdegrad (WGS84)")).not.toBeVisible();
 await panel.getByRole("button",{name:"Søk sted eller adresse"}).click();
 const picker=page.getByRole("dialog",{name:"Søk sted eller adresse"});
 await expect(picker.getByRole("combobox")).toBeFocused();
 await expect(picker.getByRole("combobox")).toBeInViewport({ratio:1});
 await picker.getByRole("combobox").fill("Testgata 1");
 await picker.getByRole("option",{name:"Velg Testgata 1 · Adresse · Testkommune",exact:true}).click();
 await expect(picker).not.toBeVisible();
 await expect(panel.getByText("Testgata 1 · Testkommune",{exact:true})).toBeVisible();
 await expect(panel.locator("li").filter({hasText:"Møteplass"})).toHaveCount(0);
 expect(queries).toEqual(["Testgata 1"]);
 await panel.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(panel.locator("li").filter({hasText:"Møteplass"})).toHaveCount(1);
 await expect(panel.getByLabel("Lengdegrad (WGS84)")).not.toBeVisible();
 await expect(panel.locator("li").filter({hasText:"Møteplass"})).not.toContainText("11.05");
 expect(await page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.count())).toBe(0);
 // The chosen address is stored with the place and shown after reload (handbook D2).
 await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("tab",{name:"Ressurser",exact:true}).click();
 await expect(page.locator(".preparedness-panel li").filter({hasText:"Møteplass"})).toContainText("Sted: Testgata 1 · Testkommune");
});

});
