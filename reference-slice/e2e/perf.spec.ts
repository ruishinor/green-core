// Indicative only: headless Chromium on a cloud VM (software WebGL). NOT a low-end Android measurement.
import { test, expect } from "@playwright/test";
for (const N of [0, 2000]) test(`${N} areas: render and pan frame times (indicative)`, async ({ page }, info) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  const r = await page.evaluate(async (N) => {
    const core = (window as any).__gc.core;
    const items = Array.from({ length: N }, (_, i) => {
      const x = 10.99 + (i % 50) * 0.0025, y = 59.935 + Math.floor(i / 50) * 0.0013, d = 0.001;
      return { id: `p${i}`, kind: "area", title: `A${i}`, note: "", geometry: { type: "Polygon", coordinates: [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]] },
        style: { fill: "#1971c2", fillOpacity: 0.15, stroke: "#1971c2", strokeWidth: 2 }, deleted: false };
    });
    const t0 = performance.now(); core.setItems(items);
    await new Promise<void>((res) => core.map.once("idle", () => res()));
    const setMs = performance.now() - t0;
    const frames: number[] = []; let last = performance.now(), run = true;
    const tick = () => { const n = performance.now(); frames.push(n - last); last = n; if (run) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    for (let k = 0; k < 30; k++) { core.map.panBy([15, 5], { duration: 0 }); await new Promise((r) => requestAnimationFrame(() => r(null))); }
    await new Promise((r) => setTimeout(r, 300)); run = false;
    frames.sort((a, b) => a - b);
    return { setItemsToIdleMs: Math.round(setMs), frames: frames.length, p50: +frames[Math.floor(frames.length * 0.5)].toFixed(1), p95: +frames[Math.floor(frames.length * 0.95)].toFixed(1),
      rendered: core.map.queryRenderedFeatures({ layers: ["gc-fill"] }).length };
  }, N);
  console.log(`[${info.project.name}] N=${N} PERF ${JSON.stringify(r)}`);
  info.annotations.push({ type: "perf", description: JSON.stringify(r) });
  if (N) expect(r.rendered).toBeGreaterThan(0);
});
