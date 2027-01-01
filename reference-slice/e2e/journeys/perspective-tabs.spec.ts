import { test, expect } from "@playwright/test";
import { boot } from "./helpers.ts";

// C-15 / O-2: perspectives are tabs; on phones one bottom bar with five icon tabs.
for (const [width, phone] of [[320, true], [390, true], [1280, false]] as const) test(`perspective tabs at ${width}px`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Widths are emulated on the desktop project");
  await page.setViewportSize({ width, height: 844 });
  await boot(page);
  const nav = page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
  const tabs = nav.getByRole("tab");
  await expect(tabs).toHaveText(["Kart", "Liste", "Plan", "Oversikt", "Ressurser"]);
  await expect(nav.getByRole("tab", { name: "Kart" })).toHaveAttribute("aria-selected", "true");
  const box = (await nav.boundingBox())!;
  if (phone) expect(box.y + box.height).toBeGreaterThan(844 - 2); else expect(box.y).toBeLessThan(150);
  // Five equal tabs, each at least 44 px high.
  const sizes = await tabs.evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  expect(new Set(sizes.map(s => s[0])).size).toBeLessThanOrEqual(2);
  expect(sizes.every(s => s[1] >= 44)).toBe(true);
  // One row: every tab starts at the same height (a wrapped bar hid the map on phones).
  expect(new Set(await tabs.evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().top)))).size).toBe(1);
  if (phone) {
    const layout = await tabs.evaluateAll(els => els.map(el => {
      const tab = el.getBoundingClientRect();
      const icon = el.querySelector("svg")!.getBoundingClientRect();
      const label = el.querySelector("span")!;
      const bounds = label.getBoundingClientRect();
      return { top: icon.top, baseline: bounds.top, width: icon.width, height: icon.height,
        offset: Math.abs(icon.left + icon.width / 2 - tab.left - tab.width / 2),
        lines: Math.round(bounds.height / parseFloat(getComputedStyle(label).lineHeight)),
        clipped: label.scrollWidth > label.clientWidth + 1 };
    }));
    expect(new Set(layout.map(i => i.top)).size).toBe(1);
    expect(new Set(layout.map(i => i.baseline)).size).toBe(1);
    expect(layout.every(i => i.width === 24 && i.height === 24 && i.offset < 1 && i.lines === 1 && !i.clipped)).toBe(true);
  }
  // The bar never covers the work area (focus not obscured, WCAG 2.4.11).
  const stage = (await page.locator("main.stage").boundingBox())!;
  if (phone) expect(stage.y + stage.height).toBeLessThanOrEqual(box.y + 1);
  // Keyboard: arrows move between tabs, Enter opens one; only the selected tab is in the Tab order.
  await nav.getByRole("tab", { name: "Kart" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(nav.getByRole("tab", { name: "Liste" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("tab", { name: "Plan" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Plan" })).toBeVisible();
  expect(await tabs.evaluateAll(els => els.map(el => el.getAttribute("tabindex")))).toEqual(["-1", "-1", "0", "-1", "-1"]);
  await page.screenshot({ path: `e2e-artifacts/perspective-tabs-${width}.png` });
});
