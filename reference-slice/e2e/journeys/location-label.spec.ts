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
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  const field = sheet.getByRole("textbox", { name: "Sted", exact: true });
  await expect(field).toHaveValue("");
  await sheet.getByText("Posisjon", { exact: true }).click();
  await sheet.getByRole("button", { name: "Finn adresser i nærheten" }).click();
  await sheet.getByRole("button", { name: "Bruk som sted" }).click();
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
