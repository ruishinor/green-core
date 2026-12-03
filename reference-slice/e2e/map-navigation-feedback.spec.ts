import {test,expect} from "@playwright/test";
test("direct map shortcuts focus the intended point, reset and transient deletion preserve records",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>(window as any).__gc?.ready===true);
  const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
  const rows=()=>page.evaluate(async()=> (window as any).__gc.db.items.toArray());
  await nav.getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByText("Legg til med koordinater",{exact:true}).click();
  await page.getByRole("button",{name:"Legg til punkt med koordinater"}).click();
  const dialog=page.getByRole("dialog",{name:"Legg til punkt med koordinater"});
  await dialog.getByLabel("Breddegrad (WGS84)").fill("59.95");
  await dialog.getByLabel("Lengdegrad (WGS84)").fill("11.05");
  await dialog.getByRole("button",{name:"Lagre",exact:true}).click();
  const editor=page.getByRole("region",{name:"Valgt objekt"});
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Testmål");
  await editor.getByRole("button",{name:"Lagre",exact:true}).click();
  await expect(editor).toHaveCount(0);
  await expect.poll(async()=> (await rows())[0]?.title).toBe("Testmål");
  const original=(await rows())[0];
  const list=page.getByRole("region",{name:"Liste"});
  await list.getByRole("button",{name:"Vis på kart",exact:true}).click();
  const card=page.getByRole("region",{name:"Objektinformasjon"});
  await expect(card.getByText("Testmål",{exact:true})).toBeVisible();
  await expect(nav.getByRole("button",{name:"Kart",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect.poll(()=>page.evaluate(()=>{
    const m=(window as any).__gc.core.map,canvas=m.getCanvas().getBoundingClientRect();
    const card=document.querySelector(".map-card")!.getBoundingClientRect();
    const p=m.project([11.05,59.95]);const x=p.x+canvas.left,y=p.y+canvas.top;
    return x>=canvas.left&&x<=canvas.right&&y>=canvas.top&&y<=canvas.bottom&&!(x>=card.left&&x<=card.right&&y>=card.top&&y<=card.bottom);
  })).toBe(true);
  await page.getByRole("button",{name:"Tilbakestill kartvisning"}).click();
  await expect(card).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11.0496,59.9556]);
  expect(await rows()).toEqual([original]);
  await nav.getByRole("button",{name:"Liste",exact:true}).click();
  await list.getByRole("button",{name:/Testmål/}).click();
  const notice=page.locator(".toast-success");
  await Promise.all([
    expect(page.locator(".notice-band .toast-success:visible")).toHaveText(/er slettet/),
    editor.getByRole("button",{name:"Slett",exact:true}).click(),
  ]);
  // GC-UX-303: the Undo notice no longer vanishes after about a second; it stays
  // for 10 s (pausing on hover/focus) or until closed.
  await page.waitForTimeout(3000);
  await expect(notice.getByRole("button",{name:"Angre",exact:true})).toBeVisible();
  await notice.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect(notice).toHaveCount(0);
  await expect.poll(async()=> (await rows())[0]?.deleted).toBe(true);
  await nav.getByRole("button",{name:"Plan",exact:true}).click();
  await expect(notice).toHaveCount(0);
  await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
  await page.getByRole("menuitem",{name:"Slettede elementer"}).click();
  await expect(page.getByRole("button",{name:"Gjenopprett: Testmål"})).toBeVisible();
});
