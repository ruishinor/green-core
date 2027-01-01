import { test, expect } from "@playwright/test";

// Isolate the synthetic provider fixture from the real service worker. Keep
// actual worker/cache regressions in their dedicated offline browser suites.
test.use({ serviceWorkers: "block" });
test("stored point readback, explicit copy, fallback and unchanged local rows", async ({ page, context }) => {
  let requests = 0;
  await context.route("https://ws.geonorge.no/adresser/v1/**", async route => {
    requests++;
    const url = new URL(route.request().url());
    expect(url.pathname).toBe("/adresser/v1/punktsok");
    expect(url.searchParams.get("lat")).toBe("59.9876543");
    expect(url.searchParams.get("lon")).toBe("11.1234567");
    expect(url.searchParams.get("radius")).toBe("100");
    await route.fulfill({status:200,headers:{"Access-Control-Allow-Origin":"*"},json:{adresser:[{adressetekst:"Fiktiv adresse 1",kommunenavn:"Testkommune",meterDistanseTilPunkt:12}]}});
  });
  // Fail closed for other provider origins, rather than letting a mocked
  // synthetic coordinate silently reach a real source.
  await context.route("https://api.kartverket.no/**", route => route.abort());
  await context.route("https://cache.kartverket.no/**", route => route.abort());
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("button", { name: "Arbeidsområde og filer", exact: true }).click();
  await page.getByRole("menuitem", { name: "Importer elementer", exact: true }).click();
  await page.getByRole("dialog",{name:"Importer elementer",exact:true}).getByRole("button",{name:"GeoJSON",exact:true}).click();
  const dialog = page.getByRole("dialog", { name: "Importer elementer (GeoJSON)" });
  await dialog.getByLabel("Velg GeoJSON-fil").setInputFiles({
    name: "readback.geojson", mimeType: "application/geo+json",
    buffer: Buffer.from(JSON.stringify({ type: "FeatureCollection", features: [
      { type: "Feature", geometry: { type: "Point", coordinates: [11.1234567, 59.9876543] }, properties: { name: "Testpunkt" } },
      { type: "Feature", geometry: { type: "LineString", coordinates: [[11, 59], [12, 60]] }, properties: { name: "Testlinje" } },
    ] })),
  });
  await expect(dialog.getByText("2 kan importeres · 0 hoppes over")).toBeVisible();
  await dialog.getByRole("button", { name: "Importer viste elementer" }).click();
  await expect(dialog.getByRole("status")).toContainText("2 elementer importert");
  await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
  const rows = () => page.evaluate(async () => ({
    items: await (window as any).__gcWorkspace.db.items.toArray(),
    outbox: await (window as any).__gcWorkspace.db.outbox.toArray(),
  }));
  const before = await rows();
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await list.getByRole("button", { name: /Testpunkt/ }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  // Work from a cold personal point, without Playwright scrolling obscured controls into view.
  const viewport = page.viewportSize()!;
  const position = sheet.getByRole("button", { name: "Posisjon", exact: true });
  for (const [width,height] of [[320,568], [390,844], [1280,800]] as const) {
    await page.setViewportSize({ width, height });
    if (width === 1280) {
      const listAction = list.getByRole("button",{name:"Vis på kart",exact:true}).first();
      expect(await listAction.evaluate(el => {
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })).toBe(true);
    }
    const body = sheet.locator(".sheet-body");
    const swatches = body.locator(".swatches .react-aria-Radio");
    await expect(swatches).toHaveCount(6);
    const targets = await swatches.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    expect(new Set(targets.map(r => Math.round(r.y))).size).toBe(1);
    expect(targets.every(r => r.width >= 44 && r.height >= 44)).toBe(true);
    expect(await body.evaluate(n => n.scrollHeight - n.clientHeight)).toBeLessThanOrEqual(1);
    for (const name of ["Lagre", "Vis på kart", "Velg på kartet"]) {
      const action = sheet.getByRole("button", { name, exact: true });
      await expect(action).toHaveText("");
      await expect(action.locator("svg[aria-hidden=true]")).toHaveCount(1);
      await expect(action).toBeInViewport({ ratio: 1 });
    }
    await expect(position).toBeInViewport({ ratio: 1 });
    await position.press("Enter");
    const readout = page.getByRole("dialog", { name: "Posisjon", exact: true });
    await expect(readout).toBeVisible();
    expect(await readout.evaluate(n => n.scrollHeight - n.clientHeight)).toBeLessThanOrEqual(1);
    for (const name of ["Kopier koordinater", "Kopier UTM-koordinater"]) {
      const copy = readout.getByRole("button", { name, exact: true });
      await expect(copy).toHaveText("");
      await expect(copy.locator("svg[aria-hidden=true]")).toHaveCount(1);
      await expect(copy).toBeInViewport({ ratio: 1 });
      const bounds = (await copy.boundingBox())!;
      expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
    }
    const dimensions = await readout.getByRole("textbox").evaluateAll(nodes =>
      nodes.map(n => [n.scrollWidth - n.clientWidth, n.scrollHeight - n.clientHeight]));
    expect(dimensions).toHaveLength(2);
    expect(dimensions.flat().every(excess => excess <= 1)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(position).toBeFocused();
  }
  await page.setViewportSize(viewport);
  await position.click();
  const panel = page.getByRole("dialog", { name: "Posisjon", exact: true });
  const input = panel.getByRole("textbox", { name: "Breddegrad, lengdegrad (WGS84)" });
  await expect(input).toHaveValue("59.9876543, 11.1234567");
  await expect(input).toHaveAttribute("readonly", "");
  const utm = panel.getByRole("textbox", { name: "UTM (øst, nord)" });
  await expect(utm).toHaveValue("WGS84 UTM 32N (EPSG:32632): E 618472 m, N 6651938 m");
  // Simulate platform clipboard outcomes without reading or overwriting the real clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (value: string) => { (window as any).__gcCopied = value; },
    } });
  });
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBeUndefined();
  await panel.getByRole("button", { name: "Kopier koordinater" }).click();
  await expect(panel.getByRole("status")).toHaveText("Koordinatene er kopiert.");
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBe("59.9876543, 11.1234567");
  await panel.getByRole("button", { name: "Kopier UTM-koordinater" }).click();
  await expect(panel.getByRole("status")).toHaveText("Koordinatene er kopiert.");
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBe("WGS84 UTM 32N (EPSG:32632): E 618472 m, N 6651938 m");
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error("fixture denied"); }; });
  await panel.getByRole("button", { name: "Kopier koordinater" }).click();
  await expect(panel.getByRole("status")).toContainText("Kunne ikke kopiere");
  await expect(input).toHaveValue("59.9876543, 11.1234567");
  expect(requests).toBe(0);
  await expect(panel.getByText(/sendes det lagrede punktets koordinater/)).toBeVisible();
  await panel.getByRole("button", {name:"Finn adresser i nærheten"}).click();
  await expect.poll(() => requests).toBe(1);
  await expect(panel.getByText("Fiktiv adresse 1 · Testkommune · 12 m")).toBeVisible();
  await panel.getByRole("region", {name:"Adresser i nærheten"}).getByRole("button", {name:"Lukk",exact:true}).click();
  await expect(panel.getByText("Fiktiv adresse 1 · Testkommune · 12 m")).toHaveCount(0);
  await panel.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(position).toBeFocused();
  await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  await list.getByRole("button", { name: /Testlinje/ }).click();
  await expect(sheet.getByText("Posisjon", { exact: true })).toHaveCount(0);
  expect(await rows()).toEqual(before);
});
