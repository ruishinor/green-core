import {test,expect} from "@playwright/test";
test("graphical point correction stages, cancels, saves and survives offline reload",async({page,context,isMobile})=>{
 await page.goto("/");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
 await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
 await context.setOffline(true);
 try{
  await page.getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByRole("button",{name:"Legg til punkt med koordinater"}).click();
  const d=page.getByRole("dialog");
  await d.getByLabel("Breddegrad (WGS84)").fill("59.95");await d.getByLabel("Lengdegrad (WGS84)").fill("11.05");
  await d.getByRole("button",{name:"Lagre",exact:true}).click();
  const sheet=page.getByRole("region",{name:"Valgt objekt"});
  const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
  await expect(sheet).toBeVisible();
  const before=(await rows())[0];
  await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
  const editor=page.getByRole("region",{name:"Rediger geometri"});
  await expect(editor).toBeVisible();
  await expect(editor.getByRole("combobox",{name:"Punkt",exact:true})).toBeFocused();
  await expect(editor.getByRole("status")).toContainText("Valgt punkt 1 av 1");
  const tap=async()=>{
    const canvas=(await page.locator(".maplibregl-canvas").boundingBox())!;
    const x=canvas.x+canvas.width*.42,y=canvas.y+canvas.height*.75;
    if(isMobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  };
  await tap();await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeEnabled();
  expect((await rows())[0].geometry).toEqual(before.geometry);
  await editor.getByRole("button",{name:"Avbryt geometriendring"}).focus();await page.keyboard.press("Escape");
  await expect(sheet.getByRole("button",{name:"Rediger på kartet"})).toBeFocused();
  expect((await rows())[0].geometry).toEqual(before.geometry);
  await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
  await tap();await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeEnabled();
  await editor.getByRole("button",{name:"Lagre geometri"}).click();
  await expect(editor).toHaveCount(0);
  const after=(await rows())[0];expect(after.id).toBe(before.id);expect(after.geometry).not.toEqual(before.geometry);
  await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
  expect(await rows()).toEqual([after]);
 }finally{await context.setOffline(false);}
});


test("graphical line handles select without writes; insertion, undo and rejected save retain the original until commit",async({page,isMobile})=>{
 await page.goto("/");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.getByRole("button",{name:"Liste",exact:true}).click();
 await page.getByRole("button",{name:"Legg til linje eller område med koordinater"}).click();
 const form=page.getByRole("dialog",{name:"Legg til linje eller område med koordinater"});
 await form.getByRole("textbox",{name:"Koordinater (lengdegrad breddegrad)"}).fill("11.05 59.95\n11.06 59.94");
 await form.getByRole("button",{name:"Lagre koordinater"}).click();
 const sheet=page.getByRole("region",{name:"Valgt objekt"});
 await expect(sheet).toBeVisible();
 const read=()=>page.evaluate(async()=>{const db=(window as any).__gcWorkspace.db;return {items:await db.items.toArray(),outbox:await db.outbox.toArray()};});
 const original=await read();
 await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
 const editor=page.getByRole("region",{name:"Rediger geometri"});
 const vertex=editor.getByRole("combobox",{name:"Punkt",exact:true});
 const tap=async(x:number,y:number)=>{
  const canvas=(await page.locator(".maplibregl-canvas").boundingBox())!;
  if(isMobile)await page.touchscreen.tap(canvas.x+x,canvas.y+y);
  else await page.mouse.click(canvas.x+x,canvas.y+y);
 };
 const target=await page.evaluate(()=>{
  const m=(window as any).__gc.core.map;
  const p=m.project([11.06,59.94]);return {x:p.x,y:p.y};
 });
 await expect.poll(()=>page.evaluate(()=>{
  const m=(window as any).__gc.core.map;
  return m.queryRenderedFeatures({layers:["gc-geometry-preview-vertices"]}).some((f:any)=>f.properties.vertexIndex===1);
 })).toBe(true);
 await tap(target.x,target.y);
 await expect(vertex).toHaveValue("1");
 await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeDisabled();
 expect(await read()).toEqual(original);
 const box=(await page.locator(".maplibregl-canvas").boundingBox())!;
 await editor.getByRole("button",{name:"Sett inn etter valgt punkt"}).click();
 await tap(box.width*.25,box.height*.72);
 await expect(vertex.locator("option")).toHaveCount(3);
 expect(await read()).toEqual(original);
 await editor.getByRole("button",{name:"Angre siste endring"}).click();
 await expect(vertex.locator("option")).toHaveCount(2);
 expect(await read()).toEqual(original);
 await tap(box.width*.25,box.height*.72);
 await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeEnabled();
 await page.evaluate(()=>{
  const db=(window as any).__gcWorkspace.db,transaction=db.transaction;
  db.transaction=function(){db.transaction=transaction;return Promise.reject(new Error("synthetic geometry write rejection"));};
 });
 await editor.getByRole("button",{name:"Lagre geometri"}).click();
 await expect(editor.getByRole("alert")).toBeVisible();
 expect(await read()).toEqual(original);
 await editor.getByRole("button",{name:"Lagre geometri"}).click();
 await expect(editor).toHaveCount(0);
 const after=await read();
 expect(after.items).toHaveLength(1);
 expect(after.items[0].id).toBe(original.items[0].id);
 expect(after.items[0].geometry.coordinates).not.toEqual(original.items[0].geometry.coordinates);
 expect(after.items[0].geometry.coordinates).toHaveLength(2);
});
