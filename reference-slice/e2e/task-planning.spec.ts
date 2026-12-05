import {test,expect} from "@playwright/test";
import {openMoreDetails,reopenRow,saveEditor} from "./editor-save";
// Editor times are local (C-02); pin the zone so typed values map to the asserted UTC values.
test.use({ timezoneId: "UTC" });
test("plan with priority deadline and prerequisite survives reload and reflects task progress",async({page})=>{
 await page.goto("/");await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("tab",{name:"Plan",exact:true}).click();
 const plan=page.getByRole("region",{name:"Plan"}),editor=page.getByRole("region",{name:"Valgt element"});
 const rows=()=>page.evaluate(async()=>await (window as any).__gcWorkspace.db.items.toArray());
 await plan.getByRole("button",{name:"Legg til oppgave"}).click();
 await editor.getByRole("textbox",{name:"Tittel"}).fill("Åpne port");
 await saveEditor(page);
 await expect.poll(async()=> (await rows()).find((i:any)=>i.title==="Åpne port")?.id).toBeTruthy();
 const prerequisite=(await rows()).find((i:any)=>i.title==="Åpne port").id;
 await plan.getByRole("button",{name:"Legg til oppgave"}).click();
 await editor.getByRole("textbox",{name:"Tittel"}).fill("Sjekk adkomst");
 // D-12: the ordinary editor shows title, note and status; planning fields live in More details.
 await expect(editor.getByLabel("Prioritet",{exact:true})).not.toBeVisible();
 await openMoreDetails(page);
 await editor.getByLabel("Prioritet",{exact:true}).selectOption("high");
 await editor.getByLabel("Frist",{exact:true}).fill("2026-12-03T09:00");
 await editor.getByLabel("Legg til forutsetning",{exact:true}).selectOption(prerequisite);
 expect((await rows()).find((i:any)=>i.title==="Sjekk adkomst")).toBeUndefined();
 await saveEditor(page);
 await expect(page.locator("dialog[open]")).toHaveCount(0);
 await expect.poll(async()=>(await rows()).find((i:any)=>i.title==="Sjekk adkomst")).toMatchObject({priority:"high",dueAt:"2026-12-03T09:00:00.000Z",prerequisiteTaskIds:[prerequisite]});
 // The saved record shows who changed it last.
 await reopenRow(page,"Sjekk adkomst");
 await expect(editor.locator(".meta-line").first()).toContainText("Sist endret");
 await expect(editor.locator(".meta-line").first()).toContainText("av meg");
 await editor.getByRole("button",{name:"Lukk",exact:true}).click();
 await expect(plan.getByText("1 uavklarte forutsetninger")).toBeVisible();
 await plan.locator(".task-row").filter({has:page.getByRole("button",{name:"Åpne port",exact:true})}).locator(".task-status-toggle").click();
 await expect(plan.getByText("1 uavklarte forutsetninger")).toHaveCount(0);
 await page.reload();await page.waitForFunction(()=>!!(window as any).__gcWorkspace?.db);
 await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
 await expect(page.getByRole("region",{name:"Oversikt"}).getByText("Prioritet: Høy",{exact:true})).toBeVisible();
 await expect(page.getByText("Forutsetning: Åpne port · Gjort",{exact:true})).toBeVisible();
});
