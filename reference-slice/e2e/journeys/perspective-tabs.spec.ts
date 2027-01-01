import { test, expect } from "@playwright/test";
import { boot } from "./helpers.ts";

// C-15 / O-2: perspectives are tabs; on phones one bottom bar with five icon tabs.
for (const [width, phone] of [[320, true], [390, true], [1280, false]] as const) test(`perspective tabs at ${width}px`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Widths are emulated on the desktop project");
  const height = width === 320 ? 568 : 844;
  await page.setViewportSize({ width, height });
  await boot(page);
  const nav = page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
  const tabs = nav.getByRole("tab");
  await expect(tabs).toHaveText(["Kart", "Liste", "Plan", "Oversikt", "Ressurser"]);
  await expect(nav.getByRole("tab", { name: "Kart" })).toHaveAttribute("aria-selected", "true");
  const box = (await nav.boundingBox())!;
  if (phone) expect(box.y + box.height).toBeGreaterThan(height - 2); else expect(box.y).toBeLessThan(150);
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
  // Measure the first screen before a click can scroll a hidden action into view.
  for (const label of ["Liste","Plan","Oversikt","Ressurser","Kart"]) {
    await nav.getByRole("tab",{name:label,exact:true}).click();
    const overflow = await page.locator("main.stage").evaluate(main => {
      const view = main.getBoundingClientRect();
      return Array.from(main.querySelectorAll<HTMLElement>("*")).filter(el => {
        if (!el.offsetWidth || !el.offsetHeight) return false;
        if (["auto","scroll"].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) return true;
        if (!el.matches("button, input:not([type=file]), summary")) return false;
        const rect = el.getBoundingClientRect();
        return rect.bottom > view.bottom + 1 || rect.top < view.top - 1;
      }).map(el => el.getAttribute("aria-label") || el.className || el.tagName);
    });
    expect(overflow,label).toEqual([]);
  }
  const layers = page.getByRole("dialog",{name:"Kartlag",exact:true});
  await page.getByRole("button",{name:"Kartlag",exact:true}).click();
  const fits = async () => {
    const body = layers.locator(".map-visibility-body");
    expect(await body.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  };
  await expect(layers.getByRole("heading",{name:"Karttype"})).toBeVisible();
  await fits();
  const show = layers.getByRole("button",{name:"Vis i kartet",exact:true});
  await expect(show).toBeInViewport({ratio:1});
  expect(await show.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.height >= 44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  })).toBe(true);
  await show.click();
  await expect(layers.getByRole("heading",{name:"Karttype"})).toHaveCount(0);
  await expect(layers.getByRole("button",{name:"Bildekart"})).toHaveCount(0);
  await fits();
  const task = layers.getByRole("checkbox",{name:"Oppgave",exact:true});
  await expect(task).toBeInViewport({ratio:1});
  expect(await task.evaluate(el => {
    const label = el.closest("label")!;
    const range = document.createRange();
    range.selectNodeContents(label.lastChild!);
    return range.getClientRects().length;
  })).toBe(1);
  await layers.getByRole("button",{name:"Tilbake",exact:true}).press("Enter");
  await expect(show).toBeFocused();
  if (width === 320) {
    // Reflow at twice the root font size, including the short phone header.
    // The switch must wrap instead of squeezing the title to a single letter.
    await page.evaluate(() => { document.documentElement.style.fontSize="200%"; });
    const title = layers.getByRole("heading",{name:"Kartlag",exact:true});
    const titleBox = (await title.boundingBox())!;
    const switchBox = (await show.boundingBox())!;
    expect(titleBox.y+titleBox.height).toBeLessThanOrEqual(switchBox.y);
    const typeTitle = layers.getByRole("heading",{name:"Karttype"});
    expect(await typeTitle.evaluate(el => {
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.right-5,r.y+r.height/2));
    })).toBe(true);
    expect(await layers.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await page.evaluate(() => { document.documentElement.style.fontSize=""; });
  }
  await page.keyboard.press("Escape");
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
