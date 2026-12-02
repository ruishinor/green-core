import { test, expect, type Page } from "@playwright/test";

// Exercise ordinary input, not direct map methods or forced/repeated clicks.
// This does not reproduce the owner's physical browser or establish latency there.
async function tap(page: Page, mobile: boolean, fx: number, fy: number) {
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * fx, y = box.y + box.height * fy;
  // Confirm the first attempted tap targets the canvas, not a covered region.
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.classList.contains("maplibregl-canvas"), { x, y })).toBe(true);
  const start = Date.now();
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  return start;
}

test("line and point accept each intended first tap and commit exactly once", async ({ page, isMobile }, info) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const rows = () => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));
  const toolbar = page.getByRole("region", { name: "Tegning" });
  const editor = page.getByRole("region", { name: "Valgt objekt" });
  const samples: Record<string, number> = {};
  await page.getByRole("button", { name: "Legg til", exact: true }).click();
  await page.getByRole("menuitem", { name: "Linje", exact: true }).click();
  await expect(toolbar.getByText(/0 punkter/)).toBeVisible();
  let start = await tap(page, isMobile, 0.30, 0.43);
  await expect(toolbar.getByText(/1 punkt$/)).toBeVisible({ timeout: 3000 });
  samples.lineFirstTapMs = Date.now() - start;
  start = await tap(page, isMobile, 0.66, 0.53);
  await expect(toolbar.getByText(/2 punkter/)).toBeVisible({ timeout: 3000 });
  samples.lineSecondTapMs = Date.now() - start;
  start = Date.now();
  await toolbar.getByRole("button", { name: "Ferdig", exact: true }).click();
  await expect(editor).toBeVisible({ timeout: 5000 });
  samples.lineFinishMs = Date.now() - start;
  await expect.poll(rows).toHaveLength(1);
  expect((await rows())[0].geometry.type).toBe("LineString");
  expect((await rows())[0].geometry.coordinates).toHaveLength(2);
  await editor.getByRole("button", { name: "Lukk", exact: true }).click();
  await page.getByRole("button", { name: "Legg til", exact: true }).click();
  await page.getByRole("menuitem", { name: "Punkt", exact: true }).click();
  await expect(toolbar).toBeVisible();
  start = await tap(page, isMobile, 0.48, 0.62);
  await expect(editor).toBeVisible({ timeout: 5000 });
  samples.pointFirstTapToEditorMs = Date.now() - start;
  await expect.poll(rows).toHaveLength(2);
  expect((await rows()).filter((i: any) => i.kind === "point")).toHaveLength(1);
  expect((await rows()).find((i: any) => i.kind === "point").geometry.type).toBe("Point");
  await info.attach("first-tap-observations", { body: JSON.stringify({ profile: info.project.name, mobile: isMobile, ...samples }, null, 2), contentType: "application/json" });
});
