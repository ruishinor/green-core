import { expect, test } from "@playwright/test";

// Synthetic WMS coverage. Exercise browser pixels and the real local store.
// A partial image should neither hide a failed acquisition nor reveal the
// current basemap through an old date.
test.use({serviceWorkers:"block"});
test("a missing tile with available metadata does not date fallback imagery", async ({page}) => {
  let seen = false;
  const headers = {"Access-Control-Allow-Origin":"*"};
  await page.context().route("https://**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "metadata.maptiles.arcgis.com") {
      seen = true;
      return route.fulfill({headers,json:{features:[{attributes:{
        SRC_DATE2: Date.parse("2025-05-15"), SRC_DESC:"GE01", SAMP_RES:0.3,
      }}]}});
    }
    if (url.hostname === "wayback.maptiles.arcgis.com") return route.fulfill({headers,status:204});
    return route.abort();
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  await page.getByRole("button",{name:"Bildekart",exact:true}).click();
  await expect.poll(() => seen).toBe(true);
  await expect(page.locator(".ref-status [role=alert]")).toContainText("Bilder mangler");
  await expect(page.locator(".ref-switch")).toContainText("ukjent dato");
});

test("an empty photo centre is refused and visible holes have a neutral backing", async ({page}) => {
  test.setTimeout(120_000);
  let picture: Buffer;
  await page.context().route("https://**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname !== "kart.trondheim.kommune.no" || url.searchParams.get("LAYERS") !== "Raster:ortofoto1973")
      return route.abort();
    return route.fulfill({headers:{"Access-Control-Allow-Origin":"*"}, contentType:"image/png", body:picture});
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  const [missing,covered] = (await page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    m.jumpTo({center:[10.321258,63.353546],zoom:17});
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2048;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "navy"; ctx.fillRect(0,0,512,2048);
    ctx.fillStyle = "orange"; ctx.fillRect(512,0,256,2048);
    const first = canvas.toDataURL();
    ctx.fillRect(768,0,512,2048);
    return [first,canvas.toDataURL()];
  })).map(s => Buffer.from(s.split(",")[1],"base64"));
  picture = missing;
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  const library = page.locator(".ref-library");
  await library.locator(":scope > summary").click();
  await library.locator("form select").selectOption("trd-1973");
  const save = library.getByRole("button",{name:"Last ned og vis"});
  await save.click();
  await expect(page.getByRole("dialog",{name:"Kartlag",exact:true}).getByRole("alert")).toContainText("Ingen dekning",{timeout:15_000});
  await expect(library.locator("li")).toHaveCount(0);
  picture = covered;
  await save.click();
  await expect(page.locator(".ref-switch")).toContainText("07.07.1973",{timeout:15_000});
  await expect(page.locator(".ref-status")).toContainText("Grå felt");
  const mask = "gc-ref-09-image-mask";
  await page.waitForFunction(id => {
    const m = (window as any).__gc.core.map;
    return [id,"gc-ref-10-image"].every(name => m.getSource(name) && m.isSourceLoaded(name));
  },mask);
  const order = await page.evaluate(() => (window as any).__gc.core.map.getStyle().layers.map((l:any)=>l.id));
  expect(order.indexOf(mask+"-missing")).toBeGreaterThanOrEqual(0);
  expect(order.indexOf(mask+"-missing")).toBeLessThan(order.indexOf("gc-ref-10-image-pixels"));
  await page.getByRole("button",{name:"Lukk bildet"}).click();
  await page.waitForFunction(id=>!(window as any).__gc.core.map.getSource(id),mask);
});
