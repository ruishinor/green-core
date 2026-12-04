import { applySuggestion, openSuggestion } from "./apply-suggestion";
import {test,expect} from "@playwright/test";
test("private activity preview adds selected tasks once and persists after reload",async({page})=>{
 await page.goto("/");
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
 await nav.getByRole("tab",{name:"Plan",exact:true}).click();
 const plan=page.getByRole("region",{name:"Plan"});
 await expect(plan.getByText("Aktivitetsmaler",{exact:true})).toHaveCount(0);
 await applySuggestion(page,"Egenberedskap hjemme",["Gå gjennom varme og lys"]);
 await expect(plan.locator(".task-row")).toHaveCount(4);
 // Applying again offers only what is missing: existing open tasks are unticked.
 const again=await openSuggestion(page,"Egenberedskap hjemme");
 await expect(again.getByText("Finnes allerede i planen",{exact:true})).toHaveCount(4);
 await expect(again.getByRole("button",{name:"Legg til 1",exact:true})).toBeVisible();
 await again.getByRole("button",{name:"Lukk",exact:true}).click();
 await plan.getByText("Oppgavestatus – samlet oversikt",{exact:true}).click();
 const overview=plan.locator("details").filter({hasText:"Oppgavestatus – samlet oversikt"});
 await expect(overview.getByText("Ikke gjort",{exact:true}).locator("..").locator("dd")).toHaveText("4");
 expect(await plan.locator(".task-row").first().evaluate(row => {
   const tools=document.querySelector(".plan-tools");
   return !!tools && !!(row.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING);
 })).toBe(true);
 await plan.getByLabel("Filtrer oppgavestatus",{exact:true}).selectOption("done");
 await expect(overview.getByText("Ikke gjort",{exact:true}).locator("..").locator("dd")).toHaveText("4");
 await page.reload();
 await page.waitForFunction(()=> (window as any).__gc?.ready===true);
 await nav.getByRole("tab",{name:"Plan",exact:true}).click();
 await expect(plan.locator("[data-item-row]").filter({ hasText: "Gå gjennom vann og mat" })).toBeVisible();
 const rows=await page.evaluate(async()=> (await (window as any).__gc.db.items.toArray()).filter((i:any)=>!i.deleted));
 expect(rows).toHaveLength(4);
 expect(rows.some((r:any)=>r.title==="Gå gjennom varme og lys")).toBe(false);
});
