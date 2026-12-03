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
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("button", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await list.getByRole("button", { name: /Testpunkt/ }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await sheet.getByText("Posisjon", { exact: true }).click();
  const input = sheet.getByRole("textbox", { name: "Breddegrad, lengdegrad (WGS84)" });
  await expect(input).toHaveValue("59.9876543, 11.1234567");
  await expect(input).toHaveAttribute("readonly", "");
  const utm = sheet.getByRole("textbox", { name: "UTM (øst, nord)" });
  await expect(utm).toHaveValue("WGS84 UTM 32N (EPSG:32632): E 618472 m, N 6651938 m");
  // Simulate platform clipboard outcomes without reading or overwriting the real clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (value: string) => { (window as any).__gcCopied = value; },
    } });
  });
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBeUndefined();
  await sheet.getByRole("button", { name: "Kopier koordinater" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Koordinatene er kopiert.");
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBe("59.9876543, 11.1234567");
  await sheet.getByRole("button", { name: "Kopier UTM-koordinater" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Koordinatene er kopiert.");
  expect(await page.evaluate(() => (window as any).__gcCopied)).toBe("WGS84 UTM 32N (EPSG:32632): E 618472 m, N 6651938 m");
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error("fixture denied"); }; });
  await sheet.getByRole("button", { name: "Kopier koordinater" }).click();
  await expect(sheet.getByRole("status")).toContainText("Kunne ikke kopiere");
  await expect(input).toHaveValue("59.9876543, 11.1234567");
  expect(requests).toBe(0);
  await expect(sheet.getByText(/sendes det lagrede punktets koordinater/)).toBeVisible();
  await sheet.getByRole("button", {name:"Finn adresser i nærheten"}).click();
  await expect.poll(() => requests).toBe(1);
  await expect(sheet.getByText("Fiktiv adresse 1 · Testkommune · 12 m")).toBeVisible();
  await sheet.getByRole("region", {name:"Adresser i nærheten"}).getByRole("button", {name:"Lukk",exact:true}).click();
  await expect(sheet.getByText("Fiktiv adresse 1 · Testkommune · 12 m")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  await list.getByRole("button", { name: /Testlinje/ }).click();
  await expect(sheet.getByText("Posisjon", { exact: true })).toHaveCount(0);
  expect(await rows()).toEqual(before);
});
