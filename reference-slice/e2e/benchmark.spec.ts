import { saveEditor, editFromCard } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";
import { readFileSync, writeFileSync } from "node:fs";
// The Green Core interaction benchmark: draw an area, give it a semi-transparent style,
// add a note, and keep using the map — then prove it survived a reload and works offline.
import { test, expect, type Page } from "@playwright/test";

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__gc?.ready === true, null, { timeout: 30_000 });
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded(), null, { timeout: 30_000 });
}
async function tapMap(page: Page, fx: number, fy: number, touch: boolean) {
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * fx, y = box.y + box.height * fy;
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await page.waitForTimeout(120);
}
const renderedItems = (page: Page) => page.evaluate(() => {
  const m = (window as any).__gc.core.map;
  return m.querySourceFeatures("gc-items").map((f: any) => ({ id: f.properties.id, fill: f.properties.fill, fillOpacity: f.properties.fillOpacity, type: f.geometry.type }));
});
const stored = (page: Page) => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));

test("benchmark: draw area → style → note → keep using map → reload → offline", async ({ page, context, isMobile }, info) => {
  await page.goto("/");
  await ready(page);
  await page.evaluate(async () => { await (window as any).__gc.db.items.clear(); await (window as any).__gc.db.outbox.clear(); });
  await page.reload(); await ready(page);

  // 1. Start drawing an area
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Område" }).click();
  await expect(page.getByRole("region", { name: "Tegning" })).toBeVisible();

  // 2. Place three corners, PAN the map mid-drawing, place a fourth, then Finish
  await tapMap(page, 0.35, 0.35, isMobile);
  await tapMap(page, 0.60, 0.35, isMobile);
  await tapMap(page, 0.60, 0.60, isMobile);
  const before = await page.evaluate(() => (window as any).__gc.core.map.getCenter().toArray());
  await page.evaluate(() => (window as any).__gc.core.map.panBy([40, 0], { duration: 0 }));
  const during = await page.evaluate(() => (window as any).__gc.core.map.getCenter().toArray());
  expect(during[0]).not.toBeCloseTo(before[0], 6);
  await tapMap(page, 0.30, 0.62, isMobile);
  await expect(page.getByText(/4 punkter/)).toBeVisible();
  const t0 = Date.now();
  await page.getByRole("button", { name: "Ferdig" }).click();

  // 3. Committed immediately: item stored locally with default semi-transparent fill
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  const commitMs = Date.now() - t0;
  await selectPlacedMarking(page, "area", isMobile);
  const [item] = await stored(page);
  expect(item.kind).toBe("area");
  expect(item.geometry.type).toBe("Polygon");
  expect(item.geometry.coordinates[0]).toHaveLength(5); // 4 corners + closing
  expect(item.style.fillOpacity).toBeGreaterThan(0); expect(item.style.fillOpacity).toBeLessThan(1);

  // UX-03: the note is immediately reachable before scrolling or changing appearance.
  const initialNote = sheet.getByRole("textbox", { name: "Notat" });
  await expect(initialNote).toBeInViewport({ ratio: 0.5 });
  expect(await sheet.locator(".sheet-body").evaluate(el => el.scrollTop)).toBe(0);
  await initialNote.fill("Vann over veien ved låven kl. 14.");
  await saveEditor(page); // D-01: text commits on Save
  await expect.poll(async () => (await stored(page))[0]?.note).toBe("Vann over veien ved låven kl. 14.");
  await editFromCard(page);

  // 4. Style: blue, weak opacity
  // Click the actual visible radio label, not the visually hidden native input.
  // A forced input click can miss after the note changes focus or sheet scroll.
  // Require ordinary hit-testing and a committed fill before changing opacity.
  const blue = sheet.locator(".react-aria-Radio").filter({ has: page.getByRole("radio", { name: "Blå", exact: true }) });
  const weak = sheet.locator(".react-aria-Radio").filter({ has: page.getByRole("radio", { name: "Svak", exact: true }) });
  await blue.click();
  // Distinguish "style not persisted" from "style not rendered" (EXP-01, WebKit intermittent failure)
  await expect.poll(async () => (await stored(page))[0]?.style.fill, { message: "stored fill" }).toBe("#1971c2");
  await weak.click();
  await expect.poll(async () => (await stored(page))[0]?.style.fillOpacity, { message: "stored opacity" }).toBe(0.15);
  // 5. Note + title
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Oversvømt jorde");
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Vann over veien ved låven kl. 14.");
  await saveEditor(page);
  await expect.poll(async () => (await stored(page))[0]?.title).toBe("Oversvømt jorde");
  await expect.poll(async () => (await stored(page))[0]?.note).toBe("Vann over veien ved låven kl. 14.");
  await editFromCard(page);

  // Poll: after a zoom the GeoJSON source re-tiles asynchronously (a one-shot read here was flaky, 1 of 4 runs).
  await expect.poll(async () => (await renderedItems(page)).some((f: any) => f.fill === "#1971c2" && f.fillOpacity === 0.15 && f.type === "Polygon")).toBe(true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  // The sheet's actions must be reachable without scrolling the sheet (found by visual review)
  expect(await sheet.evaluate(node => node.scrollTop)).toBe(0);
  await expect(sheet.getByRole("button", { name: "Lukk" })).toBeInViewport();
  await expect(sheet.getByRole("button", { name: "Slett" })).toBeInViewport();
  await page.screenshot({ path: `e2e-artifacts/benchmark-${info.project.name}.png` });
  if (process.env.GC_EDITOR_DIAGNOSTICS === "1") {
  // GC-Q07: isolate the mobile Chromium white obstruction without presuming
  // whether it is a DOM overlay, focused editor, viewport or rendering artifact.
  // The existing benchmark uses only synthetic data. Do not record text values.
  const layout = () => page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { tag: el.tagName, classes: el.getAttribute("class"), role: el.getAttribute("role"),
        x: r.x, y: r.y, width: r.width, height: r.height,
        position: s.position, zIndex: s.zIndex, background: s.backgroundColor,
        opacity: s.opacity, pointerEvents: s.pointerEvents, display: s.display,
        overflow: s.overflow };
    };
    const stage = document.querySelector(".stage")!.getBoundingClientRect();
    const points = [0.20, 0.50, 0.80].map(fx => {
      const x = stage.x + stage.width * fx, y = stage.y + stage.height * 0.25;
      return { x, y, stack: document.elementsFromPoint(x, y).slice(0, 8).map(rect) };
    });
    const viewport = window.visualViewport;
    return { innerWidth, innerHeight, devicePixelRatio,
      visualViewport: viewport ? { width: viewport.width, height: viewport.height,
        offsetTop: viewport.offsetTop, offsetLeft: viewport.offsetLeft, scale: viewport.scale } : null,
      active: document.activeElement ? rect(document.activeElement) : null,
      elements: [...document.querySelectorAll(".stage, .map, .maplibregl-canvas, .sheet, .sheet textarea, .react-aria-Popover, [role=dialog]")].map(rect),
      hitTests: points, scrollWidth: document.documentElement.scrollWidth };
  });
  const focusedLayout = await layout();
  await page.getByRole("textbox", { name: "Notat" }).evaluate(el => (el as HTMLElement).blur());
  await expect(page.getByRole("textbox", { name: "Notat" })).not.toBeFocused();
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  await expect(sheet).toBeVisible();
  await page.screenshot({ path: `e2e-artifacts/benchmark-blurred-${info.project.name}.png` });
  const blurredLayout = await layout();
  writeFileSync(`e2e-artifacts/editor-layout-${info.project.name}.json`, JSON.stringify({ focused: focusedLayout, blurred: blurredLayout }, null, 2));
  // A non-interactive overlay may be omitted from elementsFromPoint. Inspect
  // every rendered DOM element crossing the unobstructed upper map region.
  const paintCandidates = await page.evaluate(() => {
    const stage = document.querySelector(".stage")!.getBoundingClientRect();
    const x = stage.x + stage.width / 2, y = stage.y + stage.height / 4;
    return [...document.querySelectorAll("*")].flatMap(el => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      if (r.width <= 0 || r.height <= 0 || x < r.left || x > r.right || y < r.top || y > r.bottom ||
          s.display === "none" || s.visibility === "hidden") return [];
      return [{ tag: el.tagName, classes: el.getAttribute("class"), pointerEvents: s.pointerEvents,
        background: s.backgroundColor, position: s.position, zIndex: s.zIndex, opacity: s.opacity,
        transform: s.transform, x: r.x, y: r.y, width: r.width, height: r.height }];
    });
  });
  writeFileSync(`e2e-artifacts/editor-paint-${info.project.name}.json`, JSON.stringify(paintCandidates, null, 2));
  // Read the WebGL canvas within a render callback, before the drawing buffer
  // may be cleared. A blank export is inconclusive, not a rendering failure.
  const canvasData = await page.evaluate(async () => {
    const map = (window as any).__gc.core.map;
    return await new Promise<string>(resolve => {
      const onRender = () => {
        clearTimeout(deadline);
        try { resolve(map.getCanvas().toDataURL("image/png")); }
        catch { resolve(""); }
      };
      // This optional diagnostic must not hang the functional benchmark.
      const deadline = setTimeout(() => { map.off("render", onRender); resolve(""); }, 3000);
      map.once("render", onRender);
      map.triggerRepaint();
    });
  });
  if (canvasData.startsWith("data:image/png;base64,")) {
    writeFileSync(`e2e-artifacts/editor-canvas-${info.project.name}.png`, Buffer.from(canvasData.split(",")[1], "base64"));
  }
  // Hide only the existing editor for a comparison frame, not as a fix.
  await sheet.evaluate(el => { (el as HTMLElement).style.visibility = "hidden"; });
  try {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.screenshot({ path: `e2e-artifacts/benchmark-editor-hidden-${info.project.name}.png` });
  } finally {
    // The role locator excludes hidden elements; restore through the stable DOM class.
    await page.locator(".sheet").evaluate(el => { (el as HTMLElement).style.removeProperty("visibility"); });
  }
  await expect(sheet).toBeVisible();
  }

  await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  const c1 = await page.evaluate(() => (window as any).__gc.core.map.getZoom());
  await page.getByRole("button", { name: "Zoom inn", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__gc.core.map.getZoom())).toBeGreaterThan(c1);
  await page.waitForFunction(() => !(window as any).__gc.core.map.isMoving());
  await expect.poll(async () => (await renderedItems(page)).some((f: any) => f.fill === "#1971c2" && f.fillOpacity === 0.15)).toBe(true);
  // 6b. Export through the "Arbeidsområde og filer" menu produces a geographic object exchange file (not a workspace backup)
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Arbeidsområde og filer" }).click();
  await page.getByRole("menuitem", { name: "Eksporter elementer", exact: true }).click();
  const format = page.getByRole("dialog", { name: "Eksporter elementer", exact: true });
  await expect(format.getByText(/ukryptert fil/).first()).toBeVisible();
  await format.getByRole("button", { name: "GeoJSON", exact: true }).click();
  const file = await (await dl).path();
  const fc = JSON.parse(readFileSync(file, "utf8"));
  expect(fc.features).toHaveLength(1);
  expect(fc.features[0].properties).toMatchObject({ title: "Oversvømt jorde" });

  // 7. Reload: everything is still there, and the outbox holds exactly one coalesced create
  await page.reload(); await ready(page);
  const after = await stored(page);
  expect(after).toHaveLength(1);
  expect(after[0]).toMatchObject({ title: "Oversvømt jorde", note: "Vann over veien ved låven kl. 14.", style: { fill: "#1971c2", fillOpacity: 0.15 } });
  expect(await page.evaluate(() => (window as any).__gc.db.outbox.count())).toBe(1);

  // 8. Offline start: the service worker serves the shell and the basemap (Range requests from cache)
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 20_000 });
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "ready", { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload(); await ready(page);
  await expect(page.getByRole("status").first()).toContainText("Frakoblet");
  expect((await stored(page))[0].title).toBe("Oversvømt jorde");
  await expect.poll(async () => (await renderedItems(page)).length).toBeGreaterThan(0);
  const tiles = await page.evaluate(() => { const m = (window as any).__gc.core.map; const src = "protomaps";
    return ["roads", "buildings", "water", "landuse", "earth"].reduce((n, l) => n + m.querySourceFeatures(src, { sourceLayer: l }).length, 0); });
  expect(tiles).toBeGreaterThan(100); // basemap features decoded from the cached .pmtiles while offline
  // Real placed text from both tile layers, not merely layer definitions.
  await expect.poll(() => page.evaluate(() => {
    const m = (window as any).__gc.core.map;
    const labels = m.getStyle().layers.filter((l: any) => l.type === "symbol" && l.source === "protomaps" && l.layout?.["text-field"]);
    return ["roads", "places"].every(sourceLayer => {
      const ids = labels.filter((l: any) => l["source-layer"] === sourceLayer).map((l: any) => l.id);
      return ids.length > 0 && m.queryRenderedFeatures({ layers: ids }).some((f: any) =>
        typeof f.properties?.name === "string" && f.properties.name.trim().length > 0);
    }) && !m.getStyle().glyphs && !m.getStyle().sprite;
  }), { timeout: 20_000 }).toBe(true);
  await page.waitForFunction(() => (window as any).__gc.core.map.areTilesLoaded());
  await page.screenshot({ path: `e2e-artifacts/offline-${info.project.name}.png` });
  await context.setOffline(false);
  info.annotations.push({ type: "metric", description: JSON.stringify({ commitMs, offlineBasemapFeatures: tiles }) });
  console.log(`[${info.project.name}] commit ${commitMs} ms; offline basemap features: ${tiles}`);
});

test("accessible alternative: list perspective reaches and edits items without the map", async ({ page }) => {
  await page.goto("/"); await ready(page);
  // Each test runs in a fresh browser context, so seed one area by drawing it (keyboard-free path is the list itself).
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Område" }).click();
  for (const [x, y] of [[0.4, 0.4], [0.6, 0.4], [0.5, 0.6]]) await tapMap(page, x, y, false);
  await page.getByRole("button", { name: "Ferdig" }).click();
  await selectPlacedMarking(page, "area", false);
  await page.getByRole("textbox", { name: "Tittel" }).fill("Samlingspunkt");
  await saveEditor(page);
  await page.getByRole("region", { name: "Objektinformasjon" }).getByRole("button", { name: "Lukk" }).click();
  await page.getByRole("button", { name: "Liste" }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await expect(list).toBeVisible();
  const row = list.getByRole("button", { name: /Samlingspunkt/ });
  await row.focus(); await page.keyboard.press("Enter"); // keyboard activation, no pointer
  await expect(page.getByRole("region", { name: "Valgt objekt" })).toBeVisible();
  await page.getByRole("textbox", { name: "Tittel" }).focus();
  await page.keyboard.press("End"); await page.keyboard.type(" (sjekket)");
  await page.keyboard.press("Enter"); // Enter in the title saves the form
  await expect.poll(async () => (await stored(page))[0]?.title).toMatch(/\(sjekket\)$/);
});

test("failed local draft write remains visible and can be retried", async ({ page, isMobile }) => {
  await page.goto("/"); await ready(page);
  await page.getByRole("button", { name: "Legg til" }).click();
  await page.getByRole("menuitem", { name: "Punkt" }).click();
  await tapMap(page, 0.45, 0.45, isMobile);
  await selectPlacedMarking(page, "point", isMobile);
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  // One-shot failure on the actual repository transaction; restore the original method
  // immediately so retry traverses the ordinary IndexedDB transaction.
  await page.evaluate(() => {
    const db = (window as any).__gc.db;
    const original = db.transaction;
    db.transaction = function () {
      db.transaction = original;
      return Promise.reject(new Error("synthetic local write failure"));
    };
  });
  const note = sheet.getByRole("textbox", { name: "Notat" });
  await note.fill("Ulagret prøve");
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet.locator("[data-form-status]")).toContainText("Ikke lagret.");
  await expect(note).toHaveValue("Ulagret prøve");
  expect((await stored(page))[0].note).not.toBe("Ulagret prøve");
  await sheet.locator("[data-form-status]").getByRole("button", { name: "Prøv igjen" }).click();
  await expect.poll(async () => (await stored(page))[0]?.note).toBe("Ulagret prøve");
  await expect(sheet).toHaveCount(0);
  await page.reload(); await ready(page);
  expect((await stored(page))[0].note).toBe("Ulagret prøve");
});
