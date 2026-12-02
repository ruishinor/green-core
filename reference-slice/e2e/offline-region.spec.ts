import {test,expect} from "@playwright/test";
test("explicit offline region selection rechecks cache and returns from outside coverage without changing items",async({page,context})=>{
 await page.goto("/");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
 await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
 const snapshot=()=>page.evaluate(async()=>{const db=(window as any).__gcWorkspace.db;return {items:await db.items.toArray(),outbox:await db.outbox.toArray()};});
 const before=await snapshot();
 await context.setOffline(true);
 try{
  await page.evaluate(()=> (window as any).__gc.core.map.jumpTo({center:[5.3221,60.393],zoom:13}));
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  const trigger=page.getByRole("button",{name:"Velg kartgrunnlag", exact:true});await trigger.click();
  const dialog=page.getByRole("dialog",{name:"Velg kartgrunnlag", exact:true});
  await dialog.getByRole("button",{name:"Vis Lillestrøm uten nett"}).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(11.0496,3);
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toHaveCount(0);
  expect(await snapshot()).toEqual(before);
  await page.evaluate(async()=>{for(const key of await caches.keys())if(key.startsWith("gc-basemaps-v2-"))await caches.delete(key);});
  await trigger.click();await dialog.getByRole("button",{name:"Vis Lillestrøm uten nett"}).click();
  await expect(dialog.getByRole("status")).toContainText("Frakoblet kart ble ikke lastet ned");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","failed");
  expect(await snapshot()).toEqual(before);
 }finally{await context.setOffline(false);}
});
