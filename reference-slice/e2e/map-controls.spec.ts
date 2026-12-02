import { test, expect } from "@playwright/test";

test("map zoom controls have usable touch targets and ordinary input works", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const zoomIn = page.locator(".maplibregl-ctrl-zoom-in");
  const zoomOut = page.locator(".maplibregl-ctrl-zoom-out");
  for (const control of [zoomIn, zoomOut]) {
    await expect(control).toBeVisible();
    await expect(control).toBeEnabled();
    const box = await control.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  const zoom = () => page.evaluate(() => (window as any).__gc.core.map.getZoom() as number);
  const initial = await zoom();
  await zoomIn.click();
  await expect.poll(zoom).toBeGreaterThan(initial + 0.9);
  await zoomOut.click();
  await expect.poll(zoom).toBeCloseTo(initial, 1);
});
