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

test("line counts intended first taps, supports undo and commits exactly once", async ({ page, isMobile }, info) => {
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
  const finish = toolbar.getByRole("button", { name: "Ferdig", exact: true });
  await expect(finish).toBeEnabled();
  await toolbar.getByRole("button", { name: "Angre punkt" }).click();
  await expect(toolbar.getByText(/1 punkt$/)).toBeVisible();
  await expect(finish).toBeDisabled();
  await tap(page, isMobile, 0.66, 0.53);
  await expect(toolbar.getByText(/2 punkter/)).toBeVisible();
  start = Date.now();
  await finish.click();
  await expect.poll(rows).toHaveLength(1);
  samples.lineFinishMs = Date.now() - start;
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole("region",{name:"Objektinformasjon"})).toHaveCount(0);
  expect((await rows())[0].geometry.type).toBe("LineString");
  expect((await rows())[0].geometry.coordinates).toHaveLength(2);
  await info.attach("line-tap-observations", { body: JSON.stringify({ profile: info.project.name, mobile: isMobile, ...samples }, null, 2), contentType: "application/json" });
});

test("point accepts one ordinary tap and commits exactly once", async ({ page, isMobile }, info) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const toolbar = page.getByRole("region", { name: "Tegning" });
  const editor = page.getByRole("region", { name: "Valgt objekt" });
  await page.getByRole("button", { name: "Legg til", exact: true }).click();
  await page.getByRole("menuitem", { name: "Punkt", exact: true }).click();
  await expect(toolbar).toBeVisible();
  const start = await tap(page, isMobile, 0.48, 0.62);
  const rows = () => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));
  await expect.poll(rows).toHaveLength(1);
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole("region",{name:"Objektinformasjon"})).toHaveCount(0);
  expect((await rows())[0]).toMatchObject({ kind: "point", geometry: { type: "Point" } });
  await info.attach("point-tap-observations", { body: JSON.stringify({ profile: info.project.name, mobile: isMobile, pointFirstTapToCommitMs: Date.now()-start }, null, 2), contentType: "application/json" });
});


test("crossing area gives feedback without committing and can be corrected", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  const rows = () => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));
  await page.getByRole("button", { name: "Legg til", exact: true }).click();
  await page.getByRole("menuitem", { name: "Område", exact: true }).click();
  const toolbar = page.getByRole("region", { name: "Tegning" });
  await tap(page, isMobile, 0.25, 0.38);
  await expect(toolbar.getByText(/1 punkt$/)).toBeVisible();
  await tap(page, isMobile, 0.70, 0.65);
  await expect(toolbar.getByText(/2 punkter/)).toBeVisible();
  await tap(page, isMobile, 0.70, 0.38);
  await expect(toolbar.getByText(/3 punkter/)).toBeVisible();
  await tap(page, isMobile, 0.25, 0.65);
  await expect(toolbar.getByRole("alert")).toContainText("Området kan ikke krysse seg selv");
  await expect(toolbar.getByText(/3 punkter/)).toBeVisible();
  expect(await rows()).toHaveLength(0);
  await toolbar.getByRole("button", { name: "Angre punkt" }).click();
  await expect(toolbar.getByText(/2 punkter/)).toBeVisible();
  await expect(toolbar.getByRole("alert")).toHaveCount(0);
  await tap(page, isMobile, 0.25, 0.65);
  await expect(toolbar.getByText(/3 punkter/)).toBeVisible();
  await toolbar.getByRole("button", { name: "Ferdig", exact: true }).click();
  await expect.poll(rows).toHaveLength(1);
  await expect(page.getByRole("region", { name: "Valgt objekt" })).toHaveCount(0);
  expect((await rows())[0].geometry.coordinates[0]).toHaveLength(4);
});
