import { expect, type Page } from "@playwright/test";

/**
 * Open the map's Add menu and choose one kind. The Add button is only rendered
 * while the map is idle, so a state change just after a Save (for example a
 * coverage recheck) can unmount it and its open menu between the two clicks.
 * Reopen in that case instead of waiting for a menu that no longer exists, and
 * log what was seen so the CI log shows the cause. Test timing only; the
 * application is unchanged.
 */
export async function chooseFromAddMenu(page: Page, name: string) {
  const add = page.getByRole("button", { name: /^(Legg til|Add)$/ });
  const item = page.getByRole("menuitem", { name, exact: true });
  // React Aria opens on mouse down but after a touch press. In phone emulation
  // a mouse release can land on a menu item before the test chooses it.
  const activate = await page.evaluate(() => navigator.maxTouchPoints > 0) ? "tap" : "click";
  let attempt = 0;
  await expect(async () => {
    attempt++;
    if (attempt > 1) {
      const state = await page.evaluate(() => ({
        addButtons: document.querySelectorAll(".fab").length,
        menus: document.querySelectorAll('[role="menu"]').length,
        active: document.activeElement?.tagName + (document.activeElement?.className ? "." + String(document.activeElement.className).split(" ")[0] : ""),
      }));
      console.log(`add-menu retry ${attempt} for "${name}": ${JSON.stringify(state)}`);
    }
    if (!(await item.isVisible())) await add[activate]({ timeout: 5_000 });
    await expect(item).toBeVisible({ timeout: 3_000 });
    await item[activate]({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}
