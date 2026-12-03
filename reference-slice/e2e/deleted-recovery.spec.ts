import { selectPlacedMarking } from "./select-placed-marking";
import { test, expect } from "@playwright/test";

test("personal deleted item can be recovered after reload, including a failed restore", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * 0.45, y = box.y + box.height * 0.5;
  if (isMobile) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
  await selectPlacedMarking(page, "point", isMobile);
  const editor = page.getByRole("region",{name:"Valgt objekt"});
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Gjenopprett meg");
  const rows = () => page.evaluate(async () => (window as any).__gc.db.items.toArray());
  await expect.poll(async () => (await rows())[0]?.title).toBe("Gjenopprett meg");
  const original = (await rows())[0];
  await editor.getByRole("button",{name:"Slett",exact:true}).click();
  await expect.poll(async () => (await rows())[0]?.deleted).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
  await page.getByRole("menuitem",{name:"Slettede elementer"}).click();
  const dialog=page.getByRole("dialog",{name:"Slettede elementer"});
  const restore=dialog.getByRole("button",{name:"Gjenopprett: Gjenopprett meg"});
  await expect(restore).toBeVisible();
  await page.evaluate(() => {
    const db=(window as any).__gc.db;
    const transaction=db.transaction;
    db.transaction=function () {
      db.transaction=transaction;
      return Promise.reject(new Error("synthetic restore failure"));
    };
  });
  await restore.click();
  await expect(dialog.getByRole("alert")).toContainText("kunne ikke lagres");
  expect((await rows())[0].deleted).toBe(true);
  await restore.click();
  await expect(dialog.getByText("Objektet er gjenopprettet.")).toBeVisible();
  await expect(dialog.getByText("Ingen slettede elementer.")).toBeVisible();
  await expect.poll(async () => (await rows())[0]).toMatchObject({id:original.id,deleted:false,geometry:original.geometry,title:original.title});
  expect(await page.evaluate(async () => (await (window as any).__gc.db.outbox.toArray()).some((o:any)=>o.op.type==="delete"))).toBe(false);
  await dialog.getByRole("button",{name:"Lukk"}).click();
  await page.getByRole("button",{name:"Liste",exact:true}).click();
  await expect(page.getByRole("button",{name:/Gjenopprett meg/})).toBeVisible();
});
