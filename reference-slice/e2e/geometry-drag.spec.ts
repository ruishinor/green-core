import {test,expect,type Page} from "@playwright/test";

const committed = (page: Page) => page.evaluate(async()=>{
  const db=(window as any).__gcWorkspace.db;
  return {items:await db.items.toArray(),outbox:await db.outbox.toArray()};
});
const camera = (page: Page) => page.evaluate(()=>{
  const m=(window as any).__gc.core.map,c=m.getCenter();
  return {lng:c.lng,lat:c.lat,zoom:m.getZoom()};
});
async function openShape(page:Page,type:"Point"|"Polygon",coords:string) {
  await page.getByRole("navigation",{name:"Visninger i arbeidsområdet"}).getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByText("Legg til med koordinater",{exact:true}).click();
  if (type === "Point") {
    const [longitude, latitude] = coords.split(" ");
    const name = "Legg til punkt med koordinater";
    await page.getByRole("button", { name }).click();
    const dialog = page.getByRole("dialog", { name });
    await dialog.getByLabel("Breddegrad (WGS84)").fill(latitude);
    await dialog.getByLabel("Lengdegrad (WGS84)").fill(longitude);
    await dialog.getByRole("button", { name: "Lagre", exact: true }).click();
  } else {
    const name = "Legg til linje eller område med koordinater";
    await page.getByRole("button", { name }).click();
    const dialog = page.getByRole("dialog", { name });
    await dialog.getByRole("combobox", { name: "Type" }).selectOption({ value: type });
    await dialog.getByRole("textbox", { name: "Koordinater (lengdegrad breddegrad)" }).fill(coords);
    await dialog.getByRole("button", { name: "Lagre koordinater" }).click();
  }
  const sheet=page.getByRole("region",{name:"Valgt objekt"});
  await expect(sheet).toBeVisible();
  const original=await committed(page);
  await sheet.getByRole("button",{name:"Rediger på kartet"}).click();
  await expect(page.getByRole("region",{name:"Rediger geometri"})).toBeVisible();
  return original;
}
async function center(page:Page,index:number){
  const handle=page.locator(`.gc-vertex-handle[data-vertex="${index}"]`);
  await expect(handle).toBeVisible();
  const box=(await handle.boundingBox())!;
  return {x:box.x+box.width/2,y:box.y+box.height/2};
}

test("continuous vertex movement is staged, cancellable, one undo and offline durable on Save",async({page,context,browserName,isMobile})=>{
  await page.goto("/");
  await page.waitForFunction(()=> (window as any).__gc?.ready===true);
  await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{timeout:30000});
  await context.setOffline(true);
  // Native emulated touch through Chromium's input protocol; mouse events
  // on desktop and WebKit (not a claim of native iPhone touch acceptance).
  const touch=isMobile&&browserName==="chromium"?await context.newCDPSession(page):null;
  const down=async(p:{x:number;y:number})=>{
    if(touch)await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...p,id:1}]});
    else {await page.mouse.move(p.x,p.y);await page.mouse.down();}
  };
  const move=async(p:{x:number;y:number})=>{
    if(touch)await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...p,id:1}]});
    else await page.mouse.move(p.x,p.y,{steps:6});
  };
  const up=async()=>{if(touch)await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});else await page.mouse.up();};
  const cancel=async()=>{if(touch)await touch.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});else {await page.keyboard.press("Escape");await page.mouse.up();}};
  try {
    const before=await openShape(page,"Point","11.05 59.95");
    const editor=page.getByRole("region",{name:"Rediger geometri"});
    const save=editor.getByRole("button",{name:"Lagre geometri"}),undo=editor.getByRole("button",{name:"Angre siste endring"});
    const handle=page.locator('.gc-vertex-handle[data-vertex="0"]');
    const from=await center(page,0);
    expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.closest(".gc-vertex-handle")?.getAttribute("data-vertex"),from)).toBe("0");
    expect((await handle.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    expect((await handle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(save).toBeInViewport();
    const oldCamera=await camera(page);
    const to={x:from.x+55,y:from.y};
    // A tap on the handle selects it without creating an undo or a write.
    await down(from);await up();await expect(undo).toBeDisabled();
    expect(await committed(page)).toEqual(before);
    await down(from);await move(to);
    await expect.poll(async()=>Math.abs((await center(page,0)).x-to.x)).toBeLessThan(3);
    await expect(save).toBeDisabled();
    expect(await committed(page)).toEqual(before);
    expect(await camera(page)).toEqual(oldCamera);
    await cancel();
    await expect.poll(async()=>Math.abs((await center(page,0)).x-from.x)).toBeLessThan(3);
    await expect(undo).toBeDisabled();
    expect(await committed(page)).toEqual(before);
    // A release over the editor must cancel, not place a hidden vertex.
    const panel=(await editor.boundingBox())!;
    await down(from);await move({x:panel.x+panel.width/2,y:panel.y+Math.min(20,panel.height/2)});await up();
    await expect.poll(async()=>Math.abs((await center(page,0)).x-from.x)).toBeLessThan(3);
    await expect(undo).toBeDisabled();
    expect(await committed(page)).toEqual(before);
    // A second, completed drag must create exactly one undo step, not one
    // step per intermediate pointer movement.
    await down(from);await move({x:from.x+25,y:from.y});await move(to);await up();
    await expect(undo).toBeEnabled();
    await expect.poll(async()=>Math.abs((await center(page,0)).x-to.x)).toBeLessThan(3);
    expect(await committed(page)).toEqual(before);
    await undo.click();await expect(undo).toBeDisabled();
    await expect.poll(async()=>Math.abs((await center(page,0)).x-from.x)).toBeLessThan(3);
    await down(from);await move(to);await up();
    await expect(undo).toBeEnabled();
    await save.click();await expect(editor).toHaveCount(0);
    await expect(handle).toHaveCount(0);
    const after=await committed(page);
    expect(after.items).toHaveLength(1);
    expect(after.items[0].id).toBe(before.items[0].id);
    expect(after.items[0].geometry.coordinates[0]).toBeGreaterThan(before.items[0].geometry.coordinates[0]);
    expect(after.outbox).toHaveLength(1);
    expect(after.outbox[0].op.fields.geometry).toEqual(after.items[0].geometry);
    await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
    expect(await committed(page)).toEqual(after);
  } finally {if(touch)await touch.detach();await context.setOffline(false);}
});

test("invalid dragged polygon restores the draft and blank-map panning is available",async({page,isMobile})=>{
  // The real touch path is covered above for mobile Chromium. This scenario
  // uses desktop mouse input to precisely cross the opposite polygon edge.
  test.skip(isMobile,"Precise crossing and map-pan assertion uses desktop mouse");
  await page.goto("/");
  await page.waitForFunction(()=> (window as any).__gc?.ready===true);
  const before=await openShape(page,"Polygon","11.03 59.945\n11.07 59.945\n11.07 59.955\n11.03 59.955");
  const editor=page.getByRole("region",{name:"Rediger geometri"});
  const a=await center(page,0),b=await center(page,1),d=await center(page,3);
  const to={x:a.x-8,y:(a.y+d.y)/2};
  expect(await page.evaluate(p=>!!document.elementFromPoint(p.x,p.y)?.closest(".maplibregl-canvas-container"),to)).toBe(true);
  await page.mouse.move(b.x,b.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:10});
  await expect.poll(async()=>Math.abs((await center(page,1)).x-to.x)).toBeLessThan(3);
  await page.mouse.up();
  await expect(editor.getByRole("alert")).toContainText("ugyldig geometri");
  await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeDisabled();
  await expect.poll(async()=>Math.abs((await center(page,1)).x-b.x)).toBeLessThan(3);
  expect(await committed(page)).toEqual(before);
  // Use an exposed blank-map position, not a handle or covered editor.
  const canvas=(await page.locator(".maplibregl-canvas").boundingBox())!;
  const blank={x:canvas.x+canvas.width*.72,y:canvas.y+canvas.height*.55};
  expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.classList.contains("maplibregl-canvas"),blank)).toBe(true);
  const old=await camera(page);
  await page.mouse.move(blank.x,blank.y);await page.mouse.down();await page.mouse.move(blank.x+45,blank.y+20,{steps:8});await page.mouse.up();
  await expect.poll(()=>camera(page)).not.toEqual(old);
  await expect(editor.getByRole("button",{name:"Angre siste endring"})).toBeDisabled();
  await editor.getByRole("button",{name:"Avbryt geometriendring"}).click();
  expect(await committed(page)).toEqual(before);
});
