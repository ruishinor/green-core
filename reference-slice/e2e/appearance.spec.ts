import {test,expect} from "@playwright/test";
test("system appearance, direct toggle and preferences persist without altering the workspace",async({page})=>{
 await page.emulateMedia({colorScheme:"dark"});
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 const root=page.locator("html");
 await expect(root).toHaveAttribute("data-theme","dark");
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("button",{name:"Plan",exact:true}).click();
 await page.getByRole("button",{name:"Legg til oppgave"}).click();
 const editor=page.getByRole("region",{name:"Valgt objekt"});
 await editor.getByRole("textbox",{name:"Tittel"}).fill("Bevar oppgaven");
 const items=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
 // Changing the appearance keeps the unsaved form and writes nothing.
 await page.getByRole("button",{name:"Bytt til lyst utseende"}).click();
 await expect(root).toHaveAttribute("data-theme","light");
 await expect(editor.getByRole("textbox",{name:"Tittel"})).toHaveValue("Bevar oppgaven");
 expect(await items()).toEqual([]);
 await editor.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(editor).toHaveCount(0);
 await expect.poll(async()=> (await items())[0]?.title).toBe("Bevar oppgaven");
 const before=await items();
 const gear=page.getByRole("button",{name:"Innstillinger"});
 await gear.click();
 const settings=page.getByRole("dialog",{name:"Innstillinger"});
 await settings.getByRole("combobox", {name:"Utseende", exact:true}).selectOption("dark");
 await expect(root).toHaveAttribute("data-theme","dark");
 await settings.getByText("Hvor lagres arbeidet mitt?",{exact:true}).click();
 await expect(settings.getByText("På denne enheten. Arbeidet deles ikke automatisk.")).toBeVisible();
 await settings.getByRole("button",{name:"Lukk",exact:true}).click();
 await expect(settings).toHaveCount(0);
 await page.emulateMedia({colorScheme:"light"});
 await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await expect(root).toHaveAttribute("data-theme","dark");
 expect(await items()).toEqual(before);
 await gear.click();await settings.getByRole("combobox", {name:"Utseende", exact:true}).selectOption("system");
 await expect(root).toHaveAttribute("data-theme","light");
 await settings.getByRole("button",{name:"Lukk",exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("local map appearance changes paint without replacing map or workspace layers",async({page})=>{
 await page.emulateMedia({colorScheme:"light"});
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gc?.ready);
 const snapshot=()=>page.evaluate(()=>{
   const map=(window as any).__gc.core.map;
   const style=map.getStyle();
   return {base:style.layers.filter((l:any)=>l.source==="protomaps"||l.type==="background"),
     authored:style.layers.filter((l:any)=>l.source==="gc-items"),
     sources:style.sources,center:map.getCenter().toArray(),zoom:map.getZoom()};
 });
 const before=await snapshot();
 await page.evaluate(()=>{(window as any).__gcThemeOriginalMap=(window as any).__gc.core.map;});
 await page.getByRole("button",{name:"Bytt til mørkt utseende"}).click();
 await expect.poll(async()=>JSON.stringify((await snapshot()).base)).not.toBe(JSON.stringify(before.base));
 const dark=await snapshot();
 expect(dark.base.map((l:any)=>l.id)).toEqual(before.base.map((l:any)=>l.id));
 expect(dark.authored).toEqual(before.authored);
 expect(dark.sources).toEqual(before.sources);
 expect(dark.center).toEqual(before.center);expect(dark.zoom).toEqual(before.zoom);
 expect(await page.evaluate(()=> (window as any).__gcThemeOriginalMap===(window as any).__gc.core.map)).toBe(true);
 await page.getByRole("button",{name:"Bytt til lyst utseende"}).click();
 await expect.poll(async()=>JSON.stringify((await snapshot()).base)).toBe(JSON.stringify(before.base));
});
