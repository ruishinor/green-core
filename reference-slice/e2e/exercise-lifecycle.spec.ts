import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("exercise lock, separate backup, explicit erase and recovery",async({page,context})=>{
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=>(window as any).__gcWorkspace?.db?.name==="green-core-exercise-v1");
 const ready=(exercise=true)=>page.waitForFunction(name=>(window as any).__gcWorkspace?.db?.name===name,exercise?"green-core-exercise-v1":"green-core");
 const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("tab",{name:"Plan",exact:true}).click();
 await page.getByRole("region",{name:"Plan"}).getByRole("button",{name:"Legg til oppgave",exact:true}).click();
 const editor=page.getByRole("region",{name:"Valgt element"});
 await editor.getByRole("textbox",{name:"Tittel"}).fill("Syntetisk øvelsesdata");
 await editor.getByRole("button",{name:"Lagre", exact: true}).click();
 await expect.poll(async()=>(await rows())[0]?.title).toBe("Syntetisk øvelsesdata");
 const other=await context.newPage();
 try{
  await other.goto("/?gc-workspace=exercise");
  await expect(other.getByText("Øvingsområdet åpnes når andre faner med øvingsområdet er lukket.",{exact:true})).toBeVisible();
  await expect(other.getByRole("navigation",{name:"Visninger i arbeidsområdet"})).toHaveCount(0);
 } finally {await other.close();}
 await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
 await page.getByRole("menuitem",{name:"Øvingsdata og gjenoppretting",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Øvingsdata og gjenoppretting"});
 const [download]=await Promise.all([page.waitForEvent("download"),dialog.getByRole("button",{name:"Last ned øvingskopi (JSON)"}).click()]);
 const path=await download.path();expect(path).toBeTruthy();
 const backup=await readFile(path!);
 expect(JSON.parse(backup.toString()).format).toBe("green-core/exercise-local@1");
 // One button, then a confirmation with Slett / Avbryt (owner feedback, 4 Dec 2026).
 await dialog.getByRole("button",{name:"Slett lokale øvingsdata",exact:true}).click();
 const confirm=dialog.getByRole("group",{name:/Vil du slette lokale øvingsdata/});
 await confirm.getByRole("button",{name:"Avbryt",exact:true}).click();
 expect(await rows()).toHaveLength(1);
 await dialog.getByRole("button",{name:"Slett lokale øvingsdata",exact:true}).click();
 await confirm.getByRole("button",{name:"Slett",exact:true}).click();
 await expect(dialog.getByText("Lokale øvingsdata er slettet",{exact:true})).toBeVisible();
 expect(await rows()).toHaveLength(0);
 await dialog.getByLabel("Velg øvingskopi",{exact:true}).setInputFiles({name:"exercise.json",mimeType:"application/json",buffer:backup});
 await dialog.getByRole("button",{name:"Gjenopprett øvingskopi",exact:true}).click();
 await expect(dialog.getByText("Arbeidsområdet er gjenopprettet.",{exact:true})).toBeVisible();
 expect((await rows())[0].title).toBe("Syntetisk øvelsesdata");
 await dialog.getByRole("button",{name:"Lukk",exact:true}).click();
 await page.reload();await ready();
 expect((await rows())[0].title).toBe("Syntetisk øvelsesdata");
 await page.goto("/");await ready(false);expect(await rows()).toHaveLength(0);
});


test("failed exercise erasure requires a fresh workspace read before editing",async({page})=>{
 await page.goto("/?gc-workspace=exercise");
 await page.waitForFunction(()=>(window as any).__gcWorkspace?.db?.name==="green-core-exercise-v1");
 await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
 await page.getByRole("menuitem",{name:"Øvingsdata og gjenoppretting",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Øvingsdata og gjenoppretting"});
 await page.evaluate(()=>{const db=(window as any).__gcWorkspace.db;db.transaction=()=>Promise.reject(new Error("Synthetic erase failure"));});
 await dialog.getByRole("button",{name:"Slett lokale øvingsdata",exact:true}).click();
 await dialog.getByRole("group",{name:/Vil du slette lokale øvingsdata/}).getByRole("button",{name:"Slett",exact:true}).click();
 await expect(dialog.getByRole("alert")).toContainText("Last inn siden på nytt");
 await expect(dialog.getByRole("button",{name:"Slett lokale øvingsdata",exact:true})).toBeDisabled();
 await page.keyboard.press("Escape");
 await expect(dialog).toBeVisible();
 await dialog.getByRole("button",{name:"Last inn på nytt",exact:true}).click();
 await page.waitForFunction(()=>(window as any).__gcWorkspace?.db?.name==="green-core-exercise-v1");
 await expect(dialog).toHaveCount(0);
});
