import { closeCardIfOpen } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";
import {test,expect} from "@playwright/test";
test("exercise workspace is explicit, isolated and cannot transfer data",async({page})=>{
  const ready=(exercise=false)=>page.waitForFunction(name=>(window as any).__gcWorkspace?.db?.name===name,exercise?"green-core-exercise-v1":"green-core");
  const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
  const plan=page.getByRole("region",{name:"Plan"});
  const editor=page.getByRole("region",{name:"Valgt objekt"});
  const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
  const addTask=async(title:string)=>{
    await nav.getByRole("tab",{name:"Plan",exact:true}).click();
    await plan.getByRole("button",{name:"Legg til oppgave"}).click();
    await editor.getByRole("textbox",{name:"Tittel"}).fill(title);
    await editor.getByRole("button",{name:"Lagre", exact: true}).click();
    await expect.poll(async()=>(await rows()).find((i:any)=>i.title===title)?.title).toBe(title);
    await closeCardIfOpen(page);
  };
  const switchWorkspace=async(label:string,exercise:boolean)=>{
    await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
    await page.getByRole("menuitem",{name:label,exact:true}).click();
    await page.waitForURL(url=>(url.searchParams.get("gc-workspace")==="exercise")===exercise);
    await ready(exercise);
  };
  await page.goto("/");await ready();await addTask("Personlig oppgave");
  await switchWorkspace("Åpne øvingsområde",true);
  await expect(page).toHaveURL(/gc-workspace=exercise/);
  await expect(page.getByText("ØVELSE – bruk bare øvingsdata. Lagres separat på denne enheten.",{exact:true})).toBeVisible();
  expect(await rows()).toHaveLength(0);
  await addTask("Syntetisk øvingsoppgave");
  await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
  for (const name of [
    "Eksporter elementer", "Importer elementer",
    "Sikkerhetskopi av arbeidsområdet",
  ]) {
    await expect(page.getByRole("menuitem", { name, exact: true })).toBeDisabled();
  }
  await page.keyboard.press("Escape");
  await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
  await expect(page.getByRole("button",{name:"Last ned",exact:true})).toHaveCount(0);
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await switchWorkspace("Tilbake til mitt område",false);
  await expect(page).not.toHaveURL(/gc-workspace=exercise/);
  await nav.getByRole("tab",{name:"Plan",exact:true}).click();
  await expect(plan.locator("[data-item-row]").filter({ hasText: /Personlig oppgave/ })).toBeVisible();
  expect((await rows()).map((i:any)=>i.title)).toEqual(["Personlig oppgave"]);
  await switchWorkspace("Åpne øvingsområde",true);
  await nav.getByRole("tab",{name:"Plan",exact:true}).click();
  await expect(plan.locator("[data-item-row]").filter({ hasText: /Syntetisk øvingsoppgave/ })).toBeVisible();
  expect((await rows()).map((i:any)=>i.title)).toEqual(["Syntetisk øvingsoppgave"]);
});

test("offline exercise route, stable tasks and overview remain isolated from personal transfer",async({page,context,isMobile})=>{
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=> (window as any).__gc.core.map.areTilesLoaded());
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
 await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
 await context.setOffline(true);
 try {
 await page.reload();
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=> (window as any).__gc.core.map.areTilesLoaded());
 expect(await page.evaluate(()=>navigator.onLine)).toBe(false);
 await page.getByRole("button",{name:"Legg til",exact:true}).click();
 await page.getByRole("menuitem",{name:"Linje",exact:true}).click();
 const box=(await page.locator(".maplibregl-canvas").boundingBox())!;
 for(const [x,y] of [[0.30,0.40],[0.50,0.50],[0.65,0.38]] as const){
  if(isMobile)await page.touchscreen.tap(box.x+box.width*x,box.y+box.height*y);
  else await page.mouse.click(box.x+box.width*x,box.y+box.height*y);
 }
 await page.getByRole("button",{name:"Ferdig",exact:true}).click();
  await selectPlacedMarking(page, "line", isMobile);
 const editor=page.getByRole("region",{name:"Valgt objekt"});
 await expect(editor).toBeVisible();
 const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
 const before=(await rows())[0];
 await editor.getByText("Rutepunkter i rekkefølge (3)",{exact:true}).click();
 await expect(editor.getByRole("button",{name:"Last ned rutepunkter (tekst)",exact:true})).toHaveCount(0);
 await editor.getByRole("button",{name:"Flytt punkt 2 opp",exact:true}).click();
 await expect(editor.getByText("Rekkefølgen er lagret",{exact:true})).toBeVisible();
 expect((await rows())[0].geometry.coordinates).toEqual([before.geometry.coordinates[1],before.geometry.coordinates[0],before.geometry.coordinates[2]]);
 await editor.getByRole("button",{name:"Lukk",exact:true}).click();
 await page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("tab",{name:"Plan",exact:true}).click();
 const plan=page.getByRole("region",{name:"Plan"});
 await plan.getByText("Aktivitetsmaler",{exact:true}).click();
 await plan.getByLabel("Velg mal").selectOption("household");
 await plan.getByRole("button",{name:"Legg til valgte oppgaver"}).click();
 await expect(plan.getByText("5 lagt til, 0 fantes allerede.",{exact:true})).toBeVisible();
 expect((await rows()).filter((r:any)=>r.kind==="task")).toHaveLength(5);
 const originalTitle="Gå gjennom vann og mat";
 const seed=(await rows()).find((r:any)=>r.title===originalTitle);
 expect(seed).toBeDefined();
 await plan.locator("[data-item-row]").filter({ hasText: new RegExp(originalTitle) }).click();
 await editor.getByRole("textbox",{name:"Tittel"}).fill("Synthetic translated task");
 await editor.getByRole("button",{name:"Lagre", exact: true}).click();
 await expect.poll(async()=>(await rows()).find((r:any)=>r.id===seed.id)?.title).toBe("Synthetic translated task");
 await closeCardIfOpen(page);
 const template=plan.locator("details").filter({has:page.getByText("Aktivitetsmaler",{exact:true})});
 if(!(await template.evaluate(element=>(element as HTMLDetailsElement).open))) await template.getByText("Aktivitetsmaler",{exact:true}).click();
 await template.getByLabel("Velg mal").selectOption("household");
 await template.getByRole("button",{name:"Legg til valgte oppgaver"}).click();
 await expect(template.getByText("0 lagt til, 5 fantes allerede.",{exact:true})).toBeVisible();
 expect((await rows()).filter((r:any)=>r.kind==="task")).toHaveLength(5);
 await plan.getByText("Oppgavestatus – samlet oversikt",{exact:true}).click();
 const overview=plan.locator("details").filter({hasText:"Oppgavestatus – samlet oversikt"});
 await expect(overview.getByText("Ikke gjort",{exact:true}).locator("..").locator("dd")).toHaveText("5");
 await expect(plan.getByText("Mine steder – egenberedskap",{exact:true})).toHaveCount(0);
 await page.goto("/");
 await page.waitForFunction(()=>(window as any).__gcWorkspace?.db?.name==="green-core");
 expect(await rows()).toHaveLength(0);
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=>(window as any).__gcWorkspace?.db?.name==="green-core-exercise-v1");
 expect(await rows()).toHaveLength(6);
 expect((await rows()).find((r:any)=>r.id===seed.id)?.title).toBe("Synthetic translated task");
 expect((await rows()).find((r:any)=>r.id===before.id)?.geometry.coordinates).toEqual([before.geometry.coordinates[1],before.geometry.coordinates[0],before.geometry.coordinates[2]]);
 }finally{await context.setOffline(false);}
});
