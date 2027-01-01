import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

const norway = JSON.parse(readFileSync(new URL("../apps/web/src/reference-data/norge-topo.json", import.meta.url), "utf8"));

test("Kartverket and the real DSB snapshot work together after an offline restart", async ({ page, context }) => {
  // Match the other regional journeys. This one verifies two full packs,
  // two offline restarts and the map inside a newly rendered brief.
  test.setTimeout(120_000);
  const file = `/basemap/${norway.filename}`;
  const cacheName = `gc-basemaps-v2-${norway.sha256}`;
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // The worker can control the page before MapLibre and the verified
  // basemap are ready. Use the same gates as the regional package tests.
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });

  const cacheHasMap = () => page.evaluate(async ({ file, cacheName }) => {
    const cache = await caches.open(cacheName);
    return !!await cache.match(file);
  }, { file, cacheName });
  expect(await cacheHasMap()).toBe(false);

  const basemap = page.getByRole("button", { name: "Kartlag", exact: true });
  const choices = page.getByRole("dialog",{name:"Kartlag",exact:true});
  await basemap.click();
  await choices.getByRole("button", { name: "Last ned kart", exact: true }).click();
  await expect(choices.getByRole("button", { name: "Kartet er lastet ned", exact: true })).toBeDisabled({ timeout: 30_000 });
  expect(await cacheHasMap()).toBe(true);
  await page.keyboard.press("Escape");

  const packages = new Set<string>();
  page.on("response", response => {
    if (new URL(response.url()).pathname === file && response.status() === 206 && response.fromServiceWorker())
      packages.add(response.headers()["content-range"]);
  });
  await context.setOffline(true);
  try {
    // Keep both sources usable across a fresh page, without fetching a new pack.
    await page.reload();
    await page.waitForFunction(() => (window as any).__gc?.ready === true);
    await expect(basemap).toHaveAttribute("data-map-mode", "local");
    await expect.poll(() => packages.size, { timeout: 30_000 }).toBeGreaterThan(1);
    await expect.poll(() => page.evaluate(() => {
      const map = (window as any).__gc.core.map;
      return map.getLayer("gc-norway-offline")?.type === "raster" && map.isSourceLoaded("gc-norway-offline");
    })).toBe(true);
    await expect(page.getByRole("contentinfo", { name: "Kartgrunnlag" }).getByText("© Kartverket")).toBeVisible();
    // WP-E1 layer stack: the overview sits directly above the background and below the
    // detailed vector layers, which stay visible on top (no either/or switch).
    expect(await page.evaluate(() => {
      const map = (window as any).__gc.core.map, layers = map.getStyle().layers as { id: string; type: string; source?: string }[];
      const raster = layers.findIndex(l => l.id === "gc-norway-offline"), detail = layers.findIndex(l => l.source === "protomaps");
      return { below: raster >= 0 && detail > raster, detailVisible: map.getLayoutProperty(layers[detail]!.id, "visibility") !== "none",
        rasterVisible: map.getLayoutProperty("gc-norway-offline", "visibility") === "visible" };
    })).toEqual({ below: true, detailVisible: true, rasterVisible: true });

    await page.getByRole("button",{name:"Kartlag",exact:true}).click();
    const layers = page.getByRole("dialog",{name:"Kartlag",exact:true});
    await layers.getByRole("button",{name:"Vis i kartet",exact:true}).click();
    const shelters = layers.getByRole("checkbox", { name: "Offentlige tilfluktsrom" });
    await expect(shelters).not.toBeChecked();
    await shelters.check();
    await expect(layers.getByRole("searchbox", { name: "Søk etter adresse eller tilfluktsromnummer" })).toBeVisible();
    const search = layers.getByRole("searchbox", { name: "Søk etter adresse eller tilfluktsromnummer" });
    await search.fill("Borre Idrettspark");
    const result = layers.getByRole("button", { name: /Borre Idrettspark.*Rom 776.*400 registrerte plasser/ });
    await expect(result).toBeVisible();
    await search.fill("776");
    await result.click();
    await expect(layers).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => {
      const map = (window as any).__gc.core.map;
      const center = map.getCenter();
      return Math.abs(center.lat - 59.42) < 0.1 &&
        map.queryRenderedFeatures({ layers: ["gc-shelter-reference"] }).length > 0;
    })).toBe(true);

    // The combined UX candidate exports the selected verified raster map, not a vector fixture.
    await page.getByRole("button",{name:"Arbeidsområde og filer",exact:true}).click();
    await page.getByRole("menuitem",{name:"Importer elementer",exact:true}).click();
    await page.getByRole("dialog",{name:"Importer elementer",exact:true}).getByRole("button",{name:"GeoJSON",exact:true}).click();
    const importer=page.getByRole("dialog",{name:"Importer elementer (GeoJSON)"});
    await importer.getByLabel("Velg GeoJSON-fil").setInputFiles({name:"overview.geojson",mimeType:"application/geo+json",buffer:Buffer.from(JSON.stringify({type:"FeatureCollection",features:[{type:"Feature",geometry:{type:"Point",coordinates:[11.05,59.95]},properties:{name:"Testpunkt"}}]}))});
    await importer.getByRole("button",{name:"Importer viste elementer"}).click();
    await expect(importer.getByRole("status")).toContainText("1 element importert");
    await importer.getByRole("button",{name:"Lukk",exact:true}).click();
    const nav=page.getByRole("navigation",{name:"Visninger i arbeidsområdet"});
    await nav.getByRole("tab",{name:"Oversikt",exact:true}).click();
    const downloading=page.waitForEvent("download",{timeout:30_000});
    await page.getByRole("button",{name:"Last ned",exact:true}).click();await page.getByRole("menuitem",{name:"Oversikt med kart (.html)"}).click();
    const download=await downloading;
    const path=await download.path();expect(path).not.toBeNull();
    const rendered=await context.newPage();
    await rendered.setContent(await readFile(path!,"utf8"));
    const image=rendered.locator("img.brief-basemap");
    await expect(image).toBeVisible();
    expect(await image.evaluate(async(el:HTMLImageElement)=>{await el.decode();return [el.naturalWidth,el.naturalHeight];})).toEqual([800,500]);
    await expect(rendered.locator(".map-credit")).toContainText("© Kartverket");
    await rendered.close();

    // Lost storage is disclosed and the existing local map still opens.
    expect(await page.evaluate(key => caches.delete(key), cacheName)).toBe(true);
    await page.reload();
    await page.waitForFunction(() => (window as any).__gc?.ready === true);
    // The overview check starts after map initialization. Establish the local
    // map and its usable control before asserting the missing-overview notice.
    await expect(basemap).toHaveAttribute("data-map-mode", "local");
    await expect(basemap).toBeEnabled();
    await expect(page.getByText(/Det lagrede kartet over Fastlands-Norge mangler/)).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
