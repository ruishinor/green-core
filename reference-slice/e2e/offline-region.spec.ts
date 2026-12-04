import {test,expect} from "@playwright/test";
test("offline, Home returns from outside the offline map area without changing items",async({page,context})=>{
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
  // Home returns to the offline map area; nothing is written.
  await page.getByRole("button",{name:"Tilbakestill kartvisning",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=> (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(11.0496,3);
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Kartlag",exact:true})).toHaveAttribute("data-map-mode","local");
  expect(await snapshot()).toEqual(before);
 }finally{await context.setOffline(false);}
});
