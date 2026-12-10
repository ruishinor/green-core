import { expect, type Page } from "@playwright/test";

/**
 * Open the map's Add menu and choose one kind. The Add button is only rendered
 * while the map is idle, so a state change just after a Save (for example a
 * coverage recheck) can unmount it and its open menu between the two clicks.
 * Reopen only before selecting an item. A selection can take effect even when
 * the automation action reports a timeout; repeating it would act on a new
 * state. Keep the normal test deadline for the single selection action.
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
        // Which of the Add button's conditions holds (App.tsx): map inert means not ready, a region check,
        // or another view; the named regions and dialogs show a drawing, a pending drawing or an open sheet.
        mapInert: document.querySelector(".map")?.hasAttribute("inert") ?? null,
        current: [...document.querySelectorAll('[aria-current="page"], [aria-selected="true"]')].map(e => e.textContent?.trim()).slice(0, 3),
        regions: [...document.querySelectorAll('[role="region"][aria-label], [role="dialog"], [role="alertdialog"], [role="status"]')].map(e => (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40)).filter(Boolean).slice(0, 8),
        url: location.pathname + location.search + location.hash,
      }));
      console.log(`add-menu retry ${attempt} for "${name}": ${JSON.stringify(state)}`);
    }
    if (!(await item.isVisible())) await add[activate]({ timeout: 5_000 });
    await expect(item).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
  // Do not retry a dispatched selection. Consumers assert the chosen kind and
  // its subsequent behaviour; the test-wide deadline remains in force.
  await item[activate]();
}
