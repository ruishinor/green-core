import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const norway = JSON.parse(readFileSync(new URL("../apps/web/src/reference-data/norge-topo.json", import.meta.url), "utf8"));

test("Kartverket and the real DSB snapshot work together after an offline restart", async ({ page, context }) => {
  const file = `/basemap/${norway.filename}`;
  const cacheName = `gc-basemaps-v2-${norway.sha256}`;
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready");

  const cacheHasMap = () => page.evaluate(async ({ file, cacheName }) => {
    const cache = await caches.open(cacheName);
    return !!await cache.match(file);
  }, { file, cacheName });
  expect(await cacheHasMap()).toBe(false);

  const basemap = page.getByRole("button", { name: "Velg kartgrunnlag" });
  const choices = page.getByRole("dialog", { name: "Velg kartgrunnlag" });
  await basemap.click();
  await choices.getByRole("button", { name: "Last ned eller vis Fastlands-Norge" }).click();
  await expect(basemap).toContainText("Fastlands-Norge (offline)");
  expect(await cacheHasMap()).toBe(true);

  const packages = new Set<string>();
  page.on("response", response => {
    if (new URL(response.url()).pathname === file && response.status() === 206 && response.fromServiceWorker())
      packages.add(response.headers()["content-range"]);
  });
  await context.setOffline(true);
  try {
    // Keep both sources usable across a fresh page, without fetching a new pack.
    await page.reload();
    await expect(basemap).toContainText("Fastlands-Norge (offline)");
    await expect.poll(() => packages.size).toBeGreaterThan(1);
    await expect.poll(() => page.evaluate(() => {
      const map = (window as any).__gc.core.map;
      return map.getLayer("gc-norway-offline")?.type === "raster" && map.isSourceLoaded("gc-norway-offline");
    })).toBe(true);
    await expect(page.getByRole("contentinfo", { name: "Kartgrunnlag" }).getByText("© Kartverket")).toBeVisible();

    await page.getByRole("button", { name: "Mer", exact: true }).click();
    await page.getByRole("menuitem", { name: "Vis objekttyper på kartet" }).click();
    const layers = page.getByRole("dialog", { name: "Vis objekttyper på kartet" });
    const shelters = layers.getByRole("checkbox", { name: "Offentlige tilfluktsrom" });
    await expect(shelters).not.toBeChecked();
    await shelters.check();
    await expect(layers.getByText(/555 registrerte steder/)).toBeVisible();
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

    // Lost storage is disclosed and the existing local map still opens.
    await page.evaluate(key => caches.delete(key), cacheName);
    await page.reload();
    await expect(page.getByText(/Det lagrede kartet over Fastlands-Norge mangler/)).toBeVisible();
    await expect(basemap).toContainText("Lokalt kart");
  } finally {
    await context.setOffline(false);
  }
});
