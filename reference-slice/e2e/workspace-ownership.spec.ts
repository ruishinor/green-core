import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
test("workspace name is deliberate, survives reload and appears in the exported text",async({page})=>{
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 // The workspace name lives in Settings; the top left shows the product name.
 await expect(page.locator(".topbar .brand")).toContainText("CoRe Awareness");
 const settings=()=>page.getByRole("button",{name:"Innstillinger",exact:true}).click();
 await settings();
 const rename=page.getByRole("button",{name:"Endre navn på arbeidsområdet",exact:true});
 await rename.click();
 const dialog=page.getByRole("form",{name:"Endre navn på arbeidsområdet"});
 await dialog.getByLabel("Navn på arbeidsområdet").fill("Testhytte");
 await dialog.getByRole("button",{name:"Avbryt",exact:true}).click();
 await expect(page.locator(".workspace-name")).toContainText("Mitt område");
 await rename.click();await dialog.getByLabel("Navn på arbeidsområdet").fill("Testhytte");
 await dialog.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(page.locator(".workspace-name")).toContainText("Testhytte");
 await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);await settings();await expect(page.locator(".workspace-name")).toContainText("Testhytte");
 await page.keyboard.press("Escape");
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
 const waiting=page.waitForEvent("download");
 await page.getByRole("button",{name:"Last ned",exact:true}).click();await page.getByRole("menuitem",{name:"Oversikt som tekst (.txt)"}).click();
 const file=await waiting;expect(await readFile((await file.path())!,"utf8")).toContain("Testhytte");
});
test("resource library reads existing resources and copies content only on request",async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async(value:string)=>{(window as any).__copiedValue=value;}}});});
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await page.getByRole("navigation").getByRole("tab",{name:"Ressurser",exact:true}).click();
 const library=page.getByRole("region",{name:"Ressurser",exact:true});
 await library.getByRole("button",{name:"Legg til ressurs",exact:true}).click();
 const editor=page.getByRole("region",{name:"Valgt element"});
 await editor.getByRole("textbox",{name:"Tittel",exact:true}).fill("Testressurs");
 await editor.getByRole("textbox",{name:"Notat",exact:true}).fill("Fiktiv kontakt 123");
 // Copy buttons are not placed on form inputs (WP-C1); nothing is copied without a request.
 await expect(editor.getByRole("button",{name:"Kopier notat",exact:true})).toHaveCount(0);
 await editor.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(editor).toHaveCount(0);
 expect(await page.evaluate(()=>(window as any).__copiedValue)).toBeUndefined();
 const search=library.getByRole("searchbox");
 const resource=library.getByRole("button",{name:"Testressurs",exact:true});
 // Save returns focus to the committed row. Begin searching after that handoff.
 await expect(resource).toBeFocused();
 await search.fill("Testressurs");
 await expect(resource).toBeVisible();
 await search.fill("unmatched");
 await expect(search).toHaveValue("unmatched");
 await expect(resource).toHaveCount(0);
 await search.fill("Testressurs");
 await expect(resource).toBeVisible();
 await search.fill("");
 await expect(search).toHaveValue("");
 await expect(resource).toBeVisible();
 expect(await page.evaluate(()=>(window as any).__copiedValue)).toBeUndefined();
 // Explicit copying uses the resource row only; reopening and saving it returns focus again.
 await library.locator(".library-resource-row").filter({hasText:"Testressurs"}).getByRole("button",{name:"Kopier ressurser",exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__copiedValue)).toBe("Testressurs\nFiktiv kontakt 123");
 await resource.focus();
 await page.keyboard.press("Enter");
 await expect(editor.getByRole("textbox",{name:"Tittel",exact:true})).toHaveValue("Testressurs");
 await editor.getByRole("button",{name:"Lagre",exact:true}).click();
 await expect(editor).toHaveCount(0);
 await expect(resource).toBeFocused();
 await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await page.getByRole("navigation").getByRole("tab",{name:"Ressurser",exact:true}).click();
 await expect(resource).toBeVisible();
});
