import { expect, type Page } from "@playwright/test";

/**
 * Open the map's Add menu and choose one kind. The Add button is only rendered
 * while the map is idle, so a state change just after a Save (for example a
 * coverage recheck) can unmount it and its open menu between the two clicks.
 * Reopen in that case instead of waiting for a menu that no longer exists, and
 * log what was seen so the CI log shows the cause. Test timing only; the
 * application is unchanged.
 *
 * Success is the outcome, not a click that returned: every choice starts
 * drawing and shows the Drawing bar. Under CI load a forced WebKit click can
 * take effect and still time out; the next attempt then finds the Drawing bar
 * and stops, instead of waiting for an Add button that drawing hides (main
 * 46d9e1e, item-visibility.spec.ts, run 47560848673).
 */
export async function chooseFromAddMenu(page: Page, name: string) {
  const add = page.getByRole("button", { name: /^(Legg til|Add)$/ });
  const item = page.getByRole("menuitem", { name, exact: true });
  const drawingBar = page.getByRole("region", { name: /^(Tegning|Drawing)$/ });
  // Headless WebKit on Linux can wait indefinitely for a visible element to be
  // "stable" before clicking (microsoft/playwright#33057). Force only there,
  // and only after the item is confirmed visible in the open menu.
  const webkit = page.context().browser()?.browserType().name() === "webkit";
  let attempt = 0;
  await expect(async () => {
    attempt++;
    if (attempt > 1 && await drawingBar.isVisible()) return;
    if (attempt > 1) {
      const state = await page.evaluate(() => ({
        addButtons: document.querySelectorAll(".fab").length,
        menus: document.querySelectorAll('[role="menu"]').length,
        active: document.activeElement?.tagName + (document.activeElement?.className ? "." + String(document.activeElement.className).split(" ")[0] : ""),
      }));
      console.log(`add-menu retry ${attempt} for "${name}": ${JSON.stringify(state)}`);
    }
    if (!(await item.isVisible())) await add.click({ timeout: 5_000 });
    await expect(item).toBeVisible({ timeout: 3_000 });
    await item.click({ timeout: 3_000, force: webkit });
    await expect(drawingBar).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}
