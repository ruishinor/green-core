import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("personal route reorders waypoints and survives reload", async ({ page, context, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  await page.getByRole("button", { name: "Legg til", exact: true }).click();
  await page.getByRole("menuitem", { name: "Linje", exact: true }).click();
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  for (const [x,y] of [[0.30,0.40],[0.50,0.50],[0.65,0.38]] as const) {
    if (isMobile) await page.touchscreen.tap(box.x+box.width*x,box.y+box.height*y);
    else await page.mouse.click(box.x+box.width*x,box.y+box.height*y);
  }
  await page.getByRole("button", { name: "Ferdig", exact: true }).click();
  const editor = page.getByRole("region", { name: "Valgt objekt" });
  await expect(editor).toBeVisible();
  const rows = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).filter((i:any) => !i.deleted));
  const original = (await rows())[0].geometry.coordinates;
  expect(original).toHaveLength(3);
  await editor.getByRole("textbox", {name:"Tittel"}).fill("Øvingsrute");
  await editor.getByText("Rutepunkter i rekkefølge (3)", {exact:true}).click();
  await editor.getByRole("button", {name:"Flytt punkt 2 opp",exact:true}).click();
  await expect(editor.getByText("Rekkefølgen er lagret",{exact:true})).toBeVisible();
  const expected = [original[1],original[0],original[2]];
  expect((await rows())[0].geometry.coordinates).toEqual(expected);
  await editor.getByRole("button", {name:"Lagre",exact:true}).click();
  await expect(page.getByRole("dialog").getByText("Endringene er lagret",{exact:true})).toBeVisible();
  await page.getByRole("dialog").getByRole("button",{name:"OK",exact:true}).click();
  await page.reload();
  await page.waitForFunction(() => (window as any).__gcWorkspace?.db);
  await page.getByRole("navigation",{name:"Arbeidsflatevisninger"}).getByRole("button",{name:"Liste",exact:true}).click();
  await page.getByRole("region",{name:"Liste"}).getByRole("button",{name:/Øvingsrute/}).click();
  await editor.getByText("Rutepunkter i rekkefølge (3)",{exact:true}).click();
  await expect(editor.getByRole("button",{name:"Flytt punkt 1 opp",exact:true})).toBeDisabled();
  await expect(editor.getByRole("button",{name:"Last ned rutepunkter (tekst)",exact:true})).toBeVisible();
  expect((await rows())[0].geometry.coordinates).toEqual(expected);
  await context.setOffline(true);
  try {
    const download = page.waitForEvent("download");
    await editor.getByRole("button",{name:"Last ned rutepunkter (tekst)",exact:true}).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("green-core-rutepunkter.txt");
    const path = await file.path(); expect(path).not.toBeNull();
    const text = await readFile(path!, "utf8");
    expect(text).toContain("Øvingsrute");
    expect(text).toContain("Vurdering:");
    expect(text).toContain("Gyldig til:");
    expect(text).toContain(expected.map((p:number[],i:number)=>`${i+1}. ${p.join(", ")}`).join("\n"));
  } finally { await context.setOffline(false); }
});
