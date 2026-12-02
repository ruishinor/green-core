import {test,expect} from "@playwright/test";
test("keyboard coordinate creation, correction and cancel preserve one object offline",async({page,context})=>{
 await page.goto("/");
 await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
 await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
 await context.setOffline(true);
 try{
  await page.getByRole("button",{name:"Liste",exact:true}).click();
  const add=page.getByRole("button",{name:"Legg til med koordinater"});
  await add.focus();await add.press("Enter");
  const dialog=page.getByRole("dialog",{name:"Legg til med koordinater"});
  const text=dialog.getByRole("textbox",{name:"Koordinater (lengdegrad breddegrad)"});
  await text.fill("11 91");await dialog.getByRole("button",{name:"Lagre koordinater"}).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
  expect(await rows()).toHaveLength(0);
  await text.fill("11.05 59.95");await dialog.getByRole("button",{name:"Lagre koordinater"}).click();
  const sheet=page.getByRole("region",{name:"Valgt objekt"});
  await expect(sheet).toBeVisible();
  const original=(await rows())[0];
  await sheet.getByRole("textbox",{name:"Tittel"}).fill("Testpunkt");
  await expect.poll(async()=> (await rows())[0].title).toBe("Testpunkt");
  await sheet.getByRole("button",{name:"Rediger koordinater"}).click();
  const edit=page.getByRole("dialog",{name:"Rediger koordinater"});
  await edit.getByRole("textbox",{name:"Koordinater (lengdegrad breddegrad)"}).fill("11.06 59.96");
  await edit.getByRole("button",{name:"Avbryt"}).click();
  expect((await rows())[0].geometry).toEqual(original.geometry);
  await sheet.getByRole("button",{name:"Rediger koordinater"}).click();
  await edit.getByRole("textbox",{name:"Koordinater (lengdegrad breddegrad)"}).fill("11.06 59.96");
  await page.evaluate(()=>{
    const db=(window as any).__gcWorkspace.db,original=db.transaction;
    db.transaction=function(){db.transaction=original;return Promise.reject(new Error("synthetic geometry write rejection"));};
  });
  await edit.getByRole("button",{name:"Lagre koordinater"}).click();
  await expect(edit.getByRole("alert")).toBeVisible();
  await expect(edit.getByRole("textbox",{name:"Koordinater (lengdegrad breddegrad)"})).toHaveValue("11.06 59.96");
  expect((await rows())[0].geometry).toEqual(original.geometry);
  await edit.getByRole("button",{name:"Lagre koordinater"}).click();
  await expect(edit).toHaveCount(0);
  expect(await rows()).toMatchObject([{id:original.id,title:"Testpunkt",geometry:{type:"Point",coordinates:[11.06,59.96]}}]);
  await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
  expect(await rows()).toMatchObject([{id:original.id,title:"Testpunkt",geometry:{type:"Point",coordinates:[11.06,59.96]}}]);
 }finally{await context.setOffline(false);}
});
