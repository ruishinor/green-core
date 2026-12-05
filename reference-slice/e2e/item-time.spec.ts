import { test, expect } from "@playwright/test";
import { openMoreDetails, reopenRow, saveEditor } from "./editor-save";
// C-02: editor times are local time on the device; stored values stay UTC.
test.use({ timezoneId: "Europe/Oslo" });
test("observation and validity times are local-time fields committed only on Save", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-03T00:00:00Z"));
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
  await nav.getByRole("tab",{name:"Liste",exact:true}).click();
  await page.getByRole("button",{name:"Legg til notat"}).click();
  const editor=page.getByRole("region",{name:"Valgt element"});
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Vannstand");
  const rows=()=>page.evaluate(async()=> (await (window as any).__gcWorkspace.db.items.toArray()).filter((i:any)=>!i.deleted));
  await openMoreDetails(page);
  const observed=editor.getByLabel("Observert",{exact:true});
  const validity=editor.getByLabel("Gyldig til",{exact:true});
  await observed.fill("2026-12-02T10:30"); // Oslo, UTC+1 in December
  await validity.fill("2026-12-02T13:00");
  expect(await rows()).toEqual([]); // nothing exists before the first Save (D-01)
  await saveEditor(page);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(async()=> (await rows())[0]).toMatchObject({title:"Vannstand",observedAt:"2026-12-02T09:30:00.000Z",validUntil:"2026-12-02T12:00:00.000Z"});
  await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
  const overview=page.getByRole("region",{name:"Oversikt"});
  await expect(overview.getByRole("heading",{name:"Dato passert"})).toBeVisible();
  await expect(overview.getByRole("button",{name:"Vannstand",exact:true})).toHaveCount(1);
  await expect(overview.getByText("Kan være utdatert",{exact:false})).toBeVisible();
  await expect(overview.locator('time[datetime="2026-12-02T12:00:00.000Z"]')).toBeVisible();
  await nav.getByRole("tab",{name:"Liste",exact:true}).click();
  await reopenRow(page,"Vannstand");
  await openMoreDetails(page);
  // The summary line shows what is inside More details.
  await expect(editor.locator(".more-details-summary")).toContainText("Observert");
  await expect(observed).toHaveValue("2026-12-02T10:30");
  // 02:30 on 28 March 2027 does not exist in Oslo (summer time starts): refused, not moved.
  await observed.fill("2027-03-28T02:30");
  await editor.getByRole("button",{name:"Lagre",exact:true}).click();
  await expect(editor.getByText("Skriv inn en fullstendig dato og et klokkeslett, eller la feltet stå tomt.").first()).toBeVisible();
  await observed.fill("2026-12-02T11:00");
  await validity.fill("");
  await saveEditor(page);
  await expect.poll(async()=> (await rows())[0]).toMatchObject({observedAt:"2026-12-02T10:00:00.000Z",validUntil:null});
});
