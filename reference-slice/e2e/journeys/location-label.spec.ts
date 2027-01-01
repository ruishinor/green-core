import { test, expect } from "@playwright/test";
import { saveEditor } from "../editor-save";

// WP-D2 (handbook Part 6): a map item can carry a location in words. A nearby address is offered as
// "Near …", never as a verified address, and nothing is stored until Save.
test.use({ serviceWorkers: "block" });
test("a point takes a nearby address as its location on Save, and lists show it", async ({ page, context }) => {
  await context.route("https://ws.geonorge.no/adresser/v1/**", route => route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" },
    json: { adresser: [{ adressetekst: "Fiktiv gate 1", kommunenavn: "Testkommune", meterDistanseTilPunkt: 12 }] } }));
  await context.route("https://api.kartverket.no/**", route => route.abort());
  await context.route("https://cache.kartverket.no/**", route => route.abort());
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("button", { name: "Arbeidsområde og filer", exact: true }).click();
  await page.getByRole("menuitem", { name: "Importer elementer", exact: true }).click();
  await page.getByRole("dialog", { name: "Importer elementer", exact: true }).getByRole("button", { name: "GeoJSON", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Importer elementer (GeoJSON)" });
  await dialog.getByLabel("Velg GeoJSON-fil").setInputFiles({ name: "p.geojson", mimeType: "application/geo+json",
    buffer: Buffer.from(JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [11.05, 59.95] }, properties: { name: "Møtepunkt" } }] })) });
  await dialog.getByRole("button", { name: "Importer viste elementer" }).click();
  await expect(dialog.getByRole("status")).toContainText("1 element");
  await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await list.getByRole("button", { name: /Møtepunkt/ }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  const field = sheet.getByRole("textbox", { name: "Sted", exact: true });
  await expect(field).toHaveValue("");
  await sheet.getByRole("button", { name: "Posisjon", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Posisjon", exact: true });
  await panel.getByRole("button", { name: "Finn adresser i nærheten" }).click();
  await panel.getByRole("button", { name: "Bruk som sted" }).click();
  await expect(panel).toHaveCount(0);
  await expect(field).toHaveValue("Nær Fiktiv gate 1");
  const stored = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].locationLabel ?? null);
  expect(await stored()).toBeNull(); // only Save commits (D-01)
  await saveEditor(page);
  await expect.poll(stored).toBe("Nær Fiktiv gate 1");
  await expect(list.locator("[data-item-row]").filter({ hasText: "Møtepunkt" })).toContainText("Nær Fiktiv gate 1");
  // Clearing the field removes the label.
  await list.getByRole("button", { name: /Møtepunkt/ }).click();
  await field.fill("");
  await saveEditor(page);
  await expect.poll(stored).toBeNull();
});

// Owner decision 3 Dec 2026: search and "Velg på kartet" in the editor move a point, saved together on Save.
test("search and Pick on map in the editor move the point only on Save", async ({ page, context, isMobile }) => {
  const headers = { "Access-Control-Allow-Origin": "*" };
  await context.route("https://api.kartverket.no/**", route => route.abort());
  await context.route("https://cache.kartverket.no/**", route => route.abort());
  await context.route("https://api.kartverket.no/stedsnavn/v1/**", route => route.fulfill({ status: 200, headers, json: { navn: [] } }));
  await context.route("https://ws.geonorge.no/adresser/v1/**", route => route.fulfill({ status: 200, headers,
    json: { adresser: [{ adressetekst: "Fiktiv gate 2", kommunenavn: "Testkommune", representasjonspunkt: { epsg: "4326", lon: 11.06, lat: 59.96 } }] } }));
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Arbeidsområde og filer", exact: true }).click();
  await page.getByRole("menuitem", { name: "Importer elementer", exact: true }).click();
  await page.getByRole("dialog", { name: "Importer elementer", exact: true }).getByRole("button", { name: "GeoJSON", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Importer elementer (GeoJSON)" });
  await dialog.getByLabel("Velg GeoJSON-fil").setInputFiles({ name: "p.geojson", mimeType: "application/geo+json",
    buffer: Buffer.from(JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [11.05, 59.95] }, properties: { name: "Møtepunkt" } }] })) });
  await dialog.getByRole("button", { name: "Importer viste elementer" }).click();
  await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
  const geometry = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].geometry.coordinates);
  const label = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].locationLabel ?? null);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await list.getByRole("button", { name: /Møtepunkt/ }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  // Undo restores a previously typed place as well as the stored position.
  const place = sheet.getByRole("textbox", { name: "Sted", exact: true });
  await place.fill("Opprinnelig møteplass");
  await sheet.getByRole("button", { name: "Søk sted eller adresse" }).click();
  await page.getByRole("combobox").last().fill("Fiktiv gate 2");
  await page.getByRole("listbox", { name: "Treff" }).getByRole("option").first().click();
  const draft = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.drafts.toArray())[0]);
  await expect.poll(draft).toMatchObject({ fields: { locationLabel: "Opprinnelig møteplass" },
    pointMove: { position:[11.06,59.96], label:expect.stringContaining("Fiktiv gate 2") } });
  // A restart and an unrelated edit must not turn a draft address into
  // a label for the stored position. Restore still requires a decision.
  await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    const item = (await db.items.toArray())[0];
    await db.items.update(item.id,{updatedAt:new Date(Date.parse(item.updatedAt)+1000).toISOString()});
  });
  page.once("dialog", dialog => void dialog.accept());
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("tab", {name:"Liste",exact:true}).click();
  await list.getByRole("button", { name: /Møtepunkt/ }).click();
  await sheet.getByRole("button", {name:"Gjenopprett",exact:true}).click();
  await expect(place).toHaveValue(/Fiktiv gate 2/);
  await expect(sheet.getByRole("status").filter({hasText:"Ny plassering"})).toContainText("59.96, 11.06");
  expect(await geometry()).toEqual([11.05,59.95]);
  expect(await label()).toBeNull();
  await sheet.getByRole("button", {name:"Behold gammel plassering"}).click();
  await expect(place).toHaveValue("Opprinnelig møteplass");
  await expect.poll(async () => (await draft())?.pointMove).toBeUndefined();
  expect(await geometry()).toEqual([11.05, 59.95]);
  // Address search sets both the position and the words.
  await sheet.getByRole("button", { name: "Søk sted eller adresse" }).click();
  const search = page.getByRole("combobox").last();
  await search.fill("Fiktiv gate 2");
  await page.getByRole("listbox", { name: "Treff" }).getByRole("option").first().click();
  await expect(sheet.getByRole("status").filter({ hasText: "Ny plassering" })).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Sted", exact: true })).toHaveValue(/Fiktiv gate 2/);
  expect(await geometry()).toEqual([11.05, 59.95]); // nothing moves before Save
  await saveEditor(page);
  await expect.poll(geometry).toEqual([11.06, 59.96]);
  await expect.poll(label).toMatch(/Fiktiv gate 2/);
  // Pick on map: the map shows for one tap, the editor returns, and Save moves the point; the old words are cleared.
  await list.getByRole("button", { name: /Møtepunkt/ }).click();
  await sheet.getByRole("button", { name: "Velg på kartet" }).click();
  const banner = page.locator(".map-pick-banner");
  await expect(banner).toContainText("Trykk i kartet der stedet er.");
  await expect(banner.getByRole("button", { name: "Avbryt" })).toBeFocused();
  const box = (await page.locator(".map canvas").boundingBox())!;
  if (isMobile) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(banner).toHaveCount(0);
  await expect(list).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Velg på kartet" })).toBeFocused();
  await expect(sheet.getByRole("textbox", { name: "Sted", exact: true })).toHaveValue("");
  expect(await geometry()).toEqual([11.06, 59.96]);
  await saveEditor(page);
  await expect.poll(async () => JSON.stringify(await geometry())).not.toBe(JSON.stringify([11.06, 59.96]));
  await expect.poll(label).toBeNull();
});
