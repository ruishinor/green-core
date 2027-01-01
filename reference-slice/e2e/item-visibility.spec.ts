import { chooseFromAddMenu } from "./open-add-menu";
import { closeCardIfOpen } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";
test("filters and visibility preserve local records", async ({page, isMobile}) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
  await chooseFromAddMenu(page, "Oppgave på kartet");
  const box=(await page.locator(".maplibregl-canvas").boundingBox())!;
  const x=box.x+box.width*0.45, y=box.y+box.height*0.45;
  if(isMobile) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
  await selectPlacedMarking(page, "task", isMobile);
  const editor=page.getByRole("region",{name:"Valgt element"});
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Sjekk møteplass");
  const rows=()=>page.evaluate(async()=> (await (window as any).__gc.db.items.toArray()).filter((i:any)=>!i.deleted));
  await editor.getByRole("button",{name:"Lagre", exact: true}).click();
  await expect.poll(async()=> (await rows())[0]?.title).toBe("Sjekk møteplass");
  await closeCardIfOpen(page);
  const rendered=()=>page.evaluate(()=> (window as any).__gc.core.map.queryRenderedFeatures({layers:["gc-task-markers"]}).length);
  await expect.poll(rendered).toBeGreaterThan(0);
  await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
  await expect(page.getByRole("menuitem",{name:"Kart"})).toHaveCount(0);
  await expect(page.getByRole("menuitem",{name:"Vis elementtyper på kartet"})).toHaveCount(0);
  await page.keyboard.press("Escape");
  const trigger = page.getByRole("button",{name:"Kartlag",exact:true});
  await trigger.click();
  const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
  await expect(dialog.getByRole("button",{name:"Lukk",exact:true})).toBeInViewport();
  await expect(dialog.getByRole("button",{name:"Vis alle markeringer",exact:true})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).click();
  await dialog.getByRole("checkbox",{name:"Oppgave",exact:true}).uncheck();
  await expect(dialog.getByRole("button",{name:"Vis alle markeringer",exact:true})).toBeInViewport();
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect(trigger).toBeFocused();
  await expect(page.getByText("Markeringer er skjult",{exact:false})).toBeVisible();
  await expect.poll(rendered).toBe(0);
  expect(await rows()).toHaveLength(1);
  await nav.getByRole("tab",{name:"Liste",exact:true}).click();
  const list=page.getByRole("region",{name:"Liste"});
  const task=list.getByRole("button",{name:/Sjekk møteplass/});
  await expect(task).toBeVisible();
  const status=list.getByRole("combobox",{name:"Filtrer oppgavestatus"});
  await status.selectOption("done");
  await expect(task).toHaveCount(0);
  await expect(list.getByText("Ingen treff")).toBeVisible();
  await status.selectOption("open");
  await task.click();
  await editor.getByRole("button",{name:"Vis på kart"}).click();
  await expect(page.getByRole("region",{name:"Objektinformasjon"})).toBeVisible();
  await expect.poll(rendered).toBeGreaterThan(0);
  await expect(page.getByText("Markeringer er skjult",{exact:false})).toHaveCount(0);
  expect((await rows())[0]).toMatchObject({kind:"task",workStatus:"open",geometry:{type:"Point"}});
});

test("reference visibility is opt-in, independent and does not write workspace records", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  const open=async()=>{await page.getByRole("button",{name:"Kartlag",exact:true}).click();await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).click();};
  const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
  const shelter=dialog.getByRole("checkbox",{name:"Offentlige tilfluktsrom"});
  const rows=()=>page.evaluate(async()=>{const db=(window as any).__gcWorkspace.db;return {items:await db.items.toArray(),outbox:await db.outbox.toArray()};});
  const visible=()=>page.evaluate(()=>(window as any).__gc.core.map.getLayoutProperty("gc-shelter-reference","visibility"));
  const rendered=()=>page.evaluate(()=>(window as any).__gc.core.map.queryRenderedFeatures({layers:["gc-shelter-reference"]}).length);
  const before=await rows();
  await open();await expect(shelter).toBeEnabled();await expect(shelter).not.toBeChecked();
  await dialog.getByRole("button",{name:"Om Offentlige tilfluktsrom",exact:true}).click();
  await expect(dialog.getByRole("tooltip")).toContainText("555 registrerte steder");
  await page.keyboard.press("Escape");
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await page.evaluate(()=> (window as any).__gcWorkspace.setSyntheticShelters({source:"synthetic-test",sourceDate:"2026-12-02",sha256:"a".repeat(64),rows:[{id:"synthetic-1",lon:11.0496,lat:59.9556,places:null}]}));
  await open();await expect(shelter).toBeEnabled();await expect(shelter).not.toBeChecked();
  await dialog.getByRole("checkbox",{name:"Punkt",exact:true}).uncheck();
  await shelter.check();
  await dialog.getByRole("button",{name:"Vis alle markeringer",exact:true}).click();
  await expect(shelter).toBeChecked();
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect.poll(visible).toBe("visible");await expect.poll(rendered).toBeGreaterThan(0);
  expect(await rows()).toEqual(before);
  await open();await shelter.uncheck();await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect.poll(visible).toBe("none");await expect.poll(rendered).toBe(0);
  expect(await rows()).toEqual(before);
});


test("hide a selected marking without deleting it or hiding its type", async ({page,isMobile}) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const rows=()=>page.evaluate(async()=>{const db=(window as any).__gcWorkspace.db;return {items:await db.items.toArray(),outbox:await db.outbox.toArray()};});
  const card=page.getByRole("region",{name:"Objektinformasjon"});
  const add=async(fx:number)=>{
    await chooseFromAddMenu(page, "Punkt");
    const b=(await page.locator(".maplibregl-canvas").boundingBox())!;
    if(isMobile)await page.touchscreen.tap(b.x+b.width*fx,b.y+b.height*.44);
    else await page.mouse.click(b.x+b.width*fx,b.y+b.height*.44);
  };
  await add(.35);
  await selectPlacedMarking(page,"point",isMobile);
  const editor=page.getByRole("region",{name:"Valgt element"});
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Første punkt");
  await editor.getByRole("button",{name:"Lagre", exact: true}).click();
  await expect.poll(async()=> (await rows()).items[0]?.title).toBe("Første punkt");
  await closeCardIfOpen(page);
  await add(.65);
  await selectPlacedMarking(page,"point",isMobile,false);
  const before=await rows();
  expect(before.items).toHaveLength(2);
  const ids=()=>page.evaluate(()=>Array.from(new Set((window as any).__gc.core.map.querySourceFeatures("gc-items").map((f:any)=>f.properties.id))).sort());
  const firstId=before.items.find(item=>item.title==="Første punkt")!.id;
  const secondId=before.items.find(item=>!item.title)!.id;
  await expect.poll(async()=> (await ids()).length).toBe(2);
  await card.getByRole("button",{name:"Skjul",exact:true}).click();
  await expect(card).toHaveCount(0);
  await expect.poll(ids).toEqual([firstId]);
  expect(await rows()).toEqual(before);
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Kartlag",exact:true});
  await expect(dialog.getByRole("tooltip")).toHaveCount(0);
  await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).click();
  await dialog.getByRole("button",{name:"Om Offentlige tilfluktsrom",exact:true}).click();
  await expect(dialog.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("tooltip")).toHaveCount(0);
  await dialog.getByRole("checkbox",{name:"Punkt",exact:true}).uncheck();
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect.poll(ids).toEqual([]);
  await page.getByRole("navigation").getByRole("tab",{name:"Liste",exact:true}).click();
  const list=page.getByRole("region",{name:"Liste"});
  await list.getByRole("button",{name:"Punkt uten navn",exact:false}).click();
  await editor.getByRole("button",{name:"Vis på kart",exact:true}).click();
  await expect(card.getByText("Punkt uten navn",{exact:true})).toBeVisible();
  await expect(card).toBeFocused();
  await expect.poll(ids).toEqual([secondId]);
  await card.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect(page.locator(".maplibregl-canvas")).toBeFocused();
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  await dialog.getByRole("button",{name:"Vis alle markeringer",exact:true}).click();
  await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect.poll(async()=> (await ids()).length).toBe(2);
  expect(await rows()).toEqual(before);
});

test("contextual help stays in the viewport and can be dismissed without closing the dialog", async ({page,hasTouch}, info) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/");
  const trigger = page.getByRole("button",{name:"Kartlag",exact:true});
  await trigger.focus();
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog",{name:"Kartlag",exact:true});
  const help = dialog.getByRole("button",{name:"Om Offentlige tilfluktsrom",exact:true});
  const tooltip = dialog.getByRole("tooltip");
  await expect(dialog.getByRole("heading",{name:"Kartlag",exact:true})).toBeFocused();
  await expect(tooltip).toHaveCount(0);
  await expect(dialog.getByRole("button",{name:"Om Kartlag",exact:true})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).press("Enter");
  await expect(help).toBeInViewport({ratio:1});
  await help.focus();
  await expect(help).toBeFocused();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toBeInViewport({ratio:1});
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await expect(help).toBeFocused();

  if (hasTouch) await help.tap();
  else await help.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toBeInViewport({ratio:1});
  const box=(await tooltip.boundingBox())!;
  expect(await tooltip.evaluate((element,point) => element.contains(document.elementFromPoint(point.x,point.y)), {
    x:box.x+box.width/2,
    y:box.y+box.height/2,
  })).toBe(true);
  if (!hasTouch) {
    await tooltip.hover();
    await expect(tooltip).toBeVisible();
    await help.click();
  }
  await page.screenshot({path:`e2e-artifacts/layers-help-320-${info.project.name}.png`});
  // At normal size all choices fit. Keep the out-of-view test under a reduced
  // visual height (as with a keyboard) where reflow is necessary.
  await dialog.getByRole("heading",{name:"Kartlag",exact:true}).click();
  await expect(tooltip).toHaveCount(0);
  await page.setViewportSize({width:320,height:240});
  await help.scrollIntoViewIfNeeded();
  await help.press("Enter");
  await expect(help).toBeInViewport({ratio:1});
  await expect(tooltip).toBeVisible();
  const hidden = await help.evaluate(element => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node.scrollHeight <= node.clientHeight || getComputedStyle(node).overflowY === "visible") continue;
      node.scrollTop = 0;
      const box = element.getBoundingClientRect(), clip = node.getBoundingClientRect();
      return { hidden: box.top >= clip.bottom || box.bottom <= clip.top };
    }
    return null;
  });
  expect(hidden?.hidden).toBe(true);
  await expect(tooltip).toHaveCount(0);
  await dialog.getByRole("heading",{name:"Kartlag",exact:true}).click();
  await expect(tooltip).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
