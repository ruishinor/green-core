import { expect, test } from "@playwright/test";
import { fixture } from "../tests/municipal-fixture";
import { photoPack } from "../tests/orthophoto-fixture";
import { chooseFromAddMenu } from "./open-add-menu";

test("the date and municipality controls stay clear of the map centre and Add", async ({page, context}, info) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready && !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  const layers = page.getByRole("button", {name:"Kartlag",exact:true});
  const library = page.locator(".ref-library");
  await layers.click();
  await library.locator(":scope > summary").click();
  await library.locator(".ref-import summary").click();
  const file = (name: string, buffer: Buffer) => ({name, mimeType:"application/octet-stream",buffer});
  await library.locator("input[type=file]").setInputFiles([
    file("5001.gcparcel",fixture().pack()), file("5002.gcparcel",fixture(false,"5002").pack()),
    file("Før.gcimage",photoPack()), file("Etter.gcimage",photoPack({captured:"2008-06-07"})),
  ]);
  await expect(library.locator("li")).toHaveCount(4);
  const go = (name: string) => library.locator("li").filter({hasText:name}).getByRole("button",{name:"Gå til"}).click();
  await go("5001");
  await layers.click();
  await library.locator(":scope > summary").click();
  await page.setViewportSize({width:320,height:568});
  const body = page.locator(".map-visibility-body");
  expect(await body.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  const more = library.getByRole("button",{name:"Valg for «Før»"});
  await expect(more).toBeInViewport({ratio:1});
  await more.press("Enter");
  await expect(library.getByRole("button",{name:"Slett",exact:true})).toBeInViewport({ratio:1});
  await more.press("Enter");
  // Switching to markings and back must preserve the open library.
  await page.getByRole("button",{name:"Vis i kartet",exact:true}).click();
  await expect(library).toBeHidden();
  await expect(page.getByRole("checkbox",{name:"Oppgave",exact:true})).toBeInViewport({ratio:1});
  await page.getByRole("button",{name:"Tilbake",exact:true}).click();
  await expect(more).toBeInViewport({ratio:1});
  await go("Før");
  await page.waitForFunction(() => {
    const map = (window as any).__gc.core.map;
    return map.getSource("gc-ref-10-image") && map.isSourceLoaded("gc-ref-10-image");
  });
  const image = page.getByRole("combobox",{name:"Sammenlign utsnitt"});
  const municipality = page.getByRole("combobox",{name:"Bytt kommunefil"});
  const close = page.getByRole("button",{name:"Lukk bildet"});
  const canvas = page.locator(".maplibregl-canvas");
  const centreClear = () => canvas.evaluate(c=>{
    const {x,y,width,height} = c.getBoundingClientRect();
    return document.elementFromPoint(x+width/2,y+height/2) === c;
  });
  const contextButton = page.locator(".ref-context");
  const details = page.locator(".ref-context-dialog");
  for (const [width,height,scale] of [[1280,800,1],[390,844,1],[667,320,1],[320,568,1],[320,568,2]] as const) {
    await page.setViewportSize({width,height});
    await page.evaluate(s => {document.documentElement.style.fontSize = s*100+"%";},scale);
    await expect.poll(() => canvas.evaluate(c=>c.clientWidth)).toBe(width);
    await expect(page.locator(".ref-date")).toBeVisible();
    if (width === 390 || width === 1280) await page.screenshot({path:info.outputPath("comparison-"+width+".png")});
    const targets = page.locator(".ref-tools select, .ref-tools > button, .layers-button, .fab, .map-reset, .maplibregl-ctrl-group button");
    await expect.poll(() => targets.evaluateAll(controls => controls.filter(el => {
      const {x,y,width,height} = el.getBoundingClientRect();
      return width < 44 || height < 44 || !el.contains(document.elementFromPoint(x+width/2,y+height/2));
    }).map(el=>el.getAttribute("aria-label")))).toEqual([]);
    await expect.poll(centreClear).toBe(true);
    await expect(page.locator(".ref-date")).toContainText("29.02.2004");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await image.focus();
  await image.press("ArrowDown");
  await expect(image.locator("option:checked")).toContainText("2008");
  await expect(image).toBeFocused();
  await image.press("ArrowUp");
  await expect(image.locator("option:checked")).toContainText("2004");
  await expect(image).toBeFocused();
  await image.press("ArrowDown");
  await expect(image.locator("option:checked")).toContainText("2008");
  await municipality.focus();
  await municipality.press("ArrowDown");
  await expect(municipality.locator("option:checked")).toContainText("5002");
  await expect(municipality).toBeFocused();
  await contextButton.click();
  await expect(details).toContainText("07.06.2008");
  await expect(details).toContainText("5002");
  await expect(details).toContainText("15.01.2026");
  await page.keyboard.press("Escape");
  await expect(contextButton).toBeFocused();
  await page.evaluate(() => {document.documentElement.style.fontSize = "";});
  await page.setViewportSize({width:390,height:844});
  await canvas.click();
  await expect(page.locator(".ref-card")).toBeVisible();
  await expect.poll(centreClear).toBe(true);
  await page.locator(".ref-card button").click();
  await chooseFromAddMenu(page,"Linje");
  await expect(contextButton).toHaveAccessibleName(/annen dato/);
  await expect(page.locator(".ref-date")).toContainText("07.06.2008");
  await page.setViewportSize({width:667,height:320});
  await expect.poll(centreClear).toBe(true);
  await page.locator(".drawbar").getByRole("button",{name:"Avbryt"}).click();
  await page.setViewportSize({width:390,height:844});
  await page.locator(".map-searchbar-directions").click();
  await expect(contextButton).toHaveAccessibleName(/annen dato/);
  await expect(page.locator(".ref-date")).toContainText("07.06.2008");
  await page.locator(".route-panel-host .close-x").click();
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(() => {document.documentElement.style.fontSize = "200%";});
  await close.click();
  await expect(close).toHaveCount(0);
  await expect(page.getByRole("menu")).toHaveCount(0);
});
