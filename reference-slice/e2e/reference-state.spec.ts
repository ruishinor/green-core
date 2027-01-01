import { test, expect } from "@playwright/test";
import { chooseFromAddMenu } from "./open-add-menu";

test.use({ serviceWorkers: "block" });

test("closing Layers supersedes a delayed area and preserves a reopened dialog", async ({ page }) => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.context().route("https://**/*", async route => {
    if (!route.request().url().includes("eiendom/v1/punkt/omrader")) return route.abort();
    started.resolve();
    await release.promise;
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: {
      type: "FeatureCollection", features: [{
        type: "Feature", geometry: { type:"Polygon", coordinates:[[
          [10.319,63.352],[10.322,63.352],[10.322,63.355],[10.319,63.355],[10.319,63.352],
        ]] }, properties:{ objekttype:"Teig", kommunenummer:"5001", lokalid:42, matrikkelnummertekst:"9/9",
          nøyaktighetsklasseteig:"Gult", meterFraPunkt:0 },
      }],
    } });
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  await page.evaluate(() => { (window as any).__gc.core.map.jumpTo({center:[10.321258,63.353546],zoom:16}); });
  const button = page.getByRole("button", {name:"Kartlag",exact:true});
  const sheet = page.getByRole("dialog", {name:"Kartlag",exact:true});
  await button.click();
  await sheet.locator(".ref-library > summary").click();
  await sheet.getByRole("button", {name:"Last ned og vis"}).click();
  await started.promise;
  await sheet.getByRole("button", {name:"Uten nett",exact:true}).click();
  await expect(sheet).toBeHidden();
  await button.click();
  release.resolve();
  await expect(sheet.getByRole("button", {name:"Avbryt",exact:true})).toHaveCount(0);
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".ref-library li")).toHaveCount(0);
  await expect(sheet.locator(".ref-panel [role=alert]")).toHaveCount(0);
  await expect(sheet.getByRole("button",{name:"Eiendomsgrenser"})).toHaveAttribute("aria-pressed","false");
  await page.keyboard.press("Escape");
  await expect(page.locator(".map-coverage-pill")).toBeVisible();
});

test("a second tap outside overlapping markings closes the chooser without inspecting a hidden parcel", async ({ page, isMobile }) => {
  let inspections = 0;
  await page.context().route("https://**/*", async route => {
    if (route.request().url().includes("GetFeatureInfo")) inspections++;
    await route.abort();
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  const canvas = page.locator(".maplibregl-canvas");
  const box = (await canvas.boundingBox())!;
  const tap = async (fraction: number) => {
    const x = box.x + box.width*fraction, y = box.y + box.height*0.4;
    if (isMobile) {
      // Preserve distinct map taps across MapLibre's double-tap interval.
      await page.waitForTimeout(510); await page.touchscreen.tap(x,y);
    } else await page.mouse.click(x,y);
  };
  for (const count of [1,2]) {
    await chooseFromAddMenu(page, "Punkt");
    await tap(0.45);
    await expect.poll(() => page.evaluate(() => (window as any).__gc.db.items.count())).toBe(count);
  }
  await page.getByRole("button", {name:"Kartlag",exact:true}).click();
  await page.getByRole("button", {name:"Eiendomsgrenser",exact:true}).click();
  await page.keyboard.press("Escape");
  const chooser = page.getByRole("region", {name:"Velg kartelement"});
  await tap(0.45);
  await expect(chooser).toBeVisible();
  await tap(0.72);
  await expect(chooser).toHaveCount(0);
  await expect(page.locator(".ref-card")).toHaveCount(0);
  expect(inspections).toBe(0);
});
