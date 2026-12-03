import { test, expect } from "@playwright/test";
import { openMoreDetails, reopenRow, saveEditor } from "./editor-save";
test("observation and validity times are explicit UTC fields committed only on Save", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-03T00:00:00Z"));
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
  await nav.getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByRole("button",{name:"Legg til notat"}).click();
  const editor=page.getByRole("region",{name:"Valgt objekt"});
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Vannstand");
  const rows=()=>page.evaluate(async()=> (await (window as any).__gcWorkspace.db.items.toArray()).filter((i:any)=>!i.deleted));
  await openMoreDetails(page);
  const observed=editor.getByLabel("Observert (UTC)",{exact:true});
  const validity=editor.getByLabel("Gyldig til (UTC)",{exact:true});
  await observed.fill("2026-12-02T09:30");
  await validity.fill("2026-12-02T12:00");
  expect(await rows()).toEqual([]); // nothing exists before the first Save (D-01)
  await saveEditor(page);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(async()=> (await rows())[0]).toMatchObject({title:"Vannstand",observedAt:"2026-12-02T09:30:00.000Z",validUntil:"2026-12-02T12:00:00.000Z"});
  await nav.getByRole("button",{name:"Oversikt",exact:true}).click();
  const overview=page.getByRole("region",{name:"Oversikt"});
  await expect(overview.getByRole("heading",{name:"Dato passert"})).toBeVisible();
  await expect(overview.getByRole("button",{name:"Vannstand",exact:true})).toHaveCount(1);
  await expect(overview.getByText("Kan være utdatert",{exact:false})).toBeVisible();
  await expect(overview.locator('time[datetime="2026-12-02T12:00:00.000Z"]')).toBeVisible();
  await nav.getByRole("button",{name:"Liste",exact:true}).click();
  await reopenRow(page,"Vannstand");
  await openMoreDetails(page);
  // The summary line shows what is inside More details.
  await expect(editor.locator(".more-details-summary")).toContainText("Observert");
  await observed.fill("2026-12-02T10:00");
  await validity.fill("");
  await saveEditor(page);
  await expect.poll(async()=> (await rows())[0]).toMatchObject({observedAt:"2026-12-02T10:00:00.000Z",validUntil:null});
});
