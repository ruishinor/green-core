import {test,expect} from "@playwright/test";
test("graphical point correction stages, cancels, saves and survives offline reload",async({page,context,isMobile})=>{
 await page.goto("/");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
 await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
 await context.setOffline(true);
 try{
  await page.getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByRole("button",{name:"Legg til med koordinater"}).click();
  const d=page.getByRole("dialog",{name:"Legg til med koordinater"});
  await d.getByLabel("Koordinater (lengdegrad breddegrad)").fill("11.05 59.95");
  await d.getByRole("button",{name:"Lagre koordinater",exact:true}).click();
  const sheet=page.getByRole("region",{name:"Valgt objekt"});
  const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
  await expect(sheet).toBeVisible();
  const before=(await rows())[0];
  await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
  const editor=page.getByRole("region",{name:"Rediger geometri"});
  await expect(editor).toBeVisible();
  const tap=async()=>{
    const canvas=(await page.locator(".maplibregl-canvas").boundingBox())!;
    const x=canvas.x+canvas.width*.42,y=canvas.y+canvas.height*.75;
    if(isMobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  };
  await tap();await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeEnabled();
  expect((await rows())[0].geometry).toEqual(before.geometry);
  await editor.getByRole("button",{name:"Avbryt geometriendring"}).click();
  expect((await rows())[0].geometry).toEqual(before.geometry);
  await expect(sheet.getByRole("button",{name:"Rediger på kartet"})).toBeFocused();
  await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
  await tap();await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeEnabled();
  await editor.getByRole("button",{name:"Lagre geometri"}).click();
  await expect(editor).toHaveCount(0);
  const after=(await rows())[0];expect(after.id).toBe(before.id);expect(after.geometry).not.toEqual(before.geometry);
  await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
  expect(await rows()).toEqual([after]);
 }finally{await context.setOffline(false);}
});
