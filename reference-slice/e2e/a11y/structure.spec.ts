import { test, expect } from "@playwright/test";
import { boot, openView, addTask, PERSPECTIVES } from "../journeys/helpers.ts";
import { horizontalOverflow, brokenAriaRefs, labelCollisions, labelInNameViolations, axeViolations } from "./structure.ts";

// One run per width on the desktop project; the mobile projects run their own device width.
const widths = [320, 390, 1280];
for (const width of widths) test(`layout and naming invariants in every perspective at ${width}px`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Widths are emulated on the desktop project");
  await page.setViewportSize({ width, height: 844 });
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Strukturtest med en ganske lang tittel som må brytes pent på smale skjermer");
  for (const view of Object.keys(PERSPECTIVES) as (keyof typeof PERSPECTIVES)[]) {
    await openView(page, view);
    const overflow = await horizontalOverflow(page);
    expect(overflow.scrollWidth, `${view}: ${overflow.offenders.join("; ")}`).toBeLessThanOrEqual(overflow.vw);
    expect(await brokenAriaRefs(page), view).toEqual([]);
    expect(await labelCollisions(page), view).toEqual([]);
    expect(await labelInNameViolations(page), view).toEqual([]);
  }
  // The task editor is where most form controls live.
  await openView(page, "plan");
  await page.getByRole("region", { name: "Plan" }).locator("[data-item-row]").first().click();
  const overflow = await horizontalOverflow(page);
  expect(overflow.scrollWidth, `editor: ${overflow.offenders.join("; ")}`).toBeLessThanOrEqual(overflow.vw);
  expect(await brokenAriaRefs(page), "editor").toEqual([]);
  expect(await labelCollisions(page), "editor").toEqual([]);
  expect(await labelInNameViolations(page), "editor").toEqual([]);
});

test("axe screening finds no WCAG A/AA violations in the perspectives", async ({ page }, info) => {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Axe");
  for (const view of Object.keys(PERSPECTIVES) as (keyof typeof PERSPECTIVES)[]) {
    await openView(page, view);
    expect(await axeViolations(page), `${info.project.name} ${view}`).toEqual([]);
  }
});
