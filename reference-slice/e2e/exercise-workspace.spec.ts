import {test,expect} from "@playwright/test";
test("exercise workspace is explicit, isolated and cannot transfer data",async({page})=>{
  const ready=()=>page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
  const nav=page.getByRole("navigation",{name:"Arbeidsflatevisninger"});
  const plan=page.getByRole("region",{name:"Plan"});
  const editor=page.getByRole("region",{name:"Valgt objekt"});
  const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
  const addTask=async(title:string)=>{
    await nav.getByRole("button",{name:"Plan",exact:true}).click();
    await plan.getByRole("button",{name:"Legg til oppgave"}).click();
    await editor.getByRole("textbox",{name:"Tittel"}).fill(title);
    await expect.poll(async()=>(await rows()).find((i:any)=>i.title===title)?.title).toBe(title);
    await editor.getByRole("button",{name:"Lukk",exact:true}).click();
  };
  const switchWorkspace=async(label:string)=>{
    await page.getByRole("button",{name:"Mer",exact:true}).click();
    await page.getByRole("menuitem",{name:label,exact:true}).click();
    await ready();
  };
  await page.goto("/");await ready();await addTask("Personlig oppgave");
  await switchWorkspace("Åpne øvingsområde");
  await expect(page).toHaveURL(/gc-workspace=exercise/);
  await expect(page.getByText("ØVELSE – bruk bare øvingsdata. Lagres separat på denne enheten.",{exact:true})).toBeVisible();
  expect(await rows()).toHaveLength(0);
  await addTask("Syntetisk øvingsoppgave");
  await page.getByRole("button",{name:"Mer",exact:true}).click();
  await expect(page.getByRole("menuitem",{name:/Eksporter objekter/})).toBeDisabled();
  await expect(page.getByRole("menuitem",{name:/Importer/})).toBeDisabled();
  await expect(page.getByRole("menuitem",{name:/Sikkerhetskopi av arbeidsflate/})).toBeDisabled();
  await page.keyboard.press("Escape");
  await nav.getByRole("button",{name:"Oversikt",exact:true}).click();
  await expect(page.getByRole("button",{name:"Last ned oversikt (tekst)"})).toHaveCount(0);
  await switchWorkspace("Tilbake til mitt område");
  await expect(page).not.toHaveURL(/gc-workspace=exercise/);
  await nav.getByRole("button",{name:"Plan",exact:true}).click();
  await expect(plan.getByRole("button",{name:/Personlig oppgave/})).toBeVisible();
  expect((await rows()).map((i:any)=>i.title)).toEqual(["Personlig oppgave"]);
  await switchWorkspace("Åpne øvingsområde");
  await nav.getByRole("button",{name:"Plan",exact:true}).click();
  await expect(plan.getByRole("button",{name:/Syntetisk øvingsoppgave/})).toBeVisible();
  expect((await rows()).map((i:any)=>i.title)).toEqual(["Syntetisk øvingsoppgave"]);
});

test("exercise route reorder and template application do not enable personal transfer",async({page,isMobile})=>{
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=> (window as any).__gc.core.map.areTilesLoaded());
 await page.getByRole("button",{name:"Legg til",exact:true}).click();
 await page.getByRole("menuitem",{name:"Linje",exact:true}).click();
 const box=(await page.locator(".maplibregl-canvas").boundingBox())!;
 for(const [x,y] of [[0.30,0.40],[0.50,0.50],[0.65,0.38]] as const){
  if(isMobile)await page.touchscreen.tap(box.x+box.width*x,box.y+box.height*y);
  else await page.mouse.click(box.x+box.width*x,box.y+box.height*y);
 }
 await page.getByRole("button",{name:"Ferdig",exact:true}).click();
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
 await page.getByRole("navigation",{name:"Arbeidsflatevisninger"}).getByRole("button",{name:"Plan",exact:true}).click();
 const plan=page.getByRole("region",{name:"Plan"});
 await plan.getByText("Aktivitetsmaler",{exact:true}).click();
 await plan.getByLabel("Velg mal").selectOption("household");
 await plan.getByRole("button",{name:"Legg til valgte oppgaver"}).click();
 await expect(plan.getByText("5 lagt til, 0 fantes allerede.",{exact:true})).toBeVisible();
 expect((await rows()).filter((r:any)=>r.kind==="task")).toHaveLength(5);
 await page.goto("/");
 await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 expect(await rows()).toHaveLength(0);
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 expect(await rows()).toHaveLength(6);
});
