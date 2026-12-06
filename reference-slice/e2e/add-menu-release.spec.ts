import { test, expect } from "@playwright/test";

// A click on "Legg til" opens the Add menu and nothing else, even when the menu is drawn under the pointer
// before the button is released (seen in WebKit: the release chose "Notat på kartet" and a note drawing
// started). Press, drag to an item and release still chooses it. See menu-press.ts.
test("a click on Legg til never chooses an item; press-drag-release still does", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  const add = page.getByRole("button", { name: "Legg til", exact: true });
  const note = page.getByRole("menuitem", { name: "Notat på kartet" });
  const drawing = page.getByRole("region", { name: "Tegning" });
  // Stand-in for the race: the menu is drawn right over its button, so the release lands on an item.
  await page.addStyleTag({ content: `.react-aria-Popover[data-trigger="MenuTrigger"]:has([role=menuitem]) { position: fixed !important; inset: auto !important;
    left: var(--fab-x) !important; top: var(--fab-y) !important; transform: translate(-50%, -85%) !important; }` });
  const box = (await add.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.evaluate(([x, y]) => { document.documentElement.style.setProperty("--fab-x", `${x}px`); document.documentElement.style.setProperty("--fab-y", `${y}px`); }, [x, y]);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(note).toBeVisible();
  // (Measured by position: while the press is held the guard keeps the menu out of hit testing.)
  const under = await page.evaluate(([x, y]) => [...document.querySelectorAll("[role=menuitem]")].find(m => {
    const r = m.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.textContent ?? null, [x, y]);
  expect(under, "the stand-in puts a menu item under the pointer").not.toBeNull();
  await page.mouse.up();
  // Nothing chosen: no drawing, the menu stays open, and an item can then be chosen as usual.
  await expect(drawing).toHaveCount(0);
  await expect(note).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(note).toHaveCount(0);
  // Press on Legg til, drag to an item, release: that item is chosen (React Aria's native-like menus).
  await page.mouse.move(x, y);
  await page.mouse.down();
  const point = page.getByRole("menuitem", { name: "Punkt", exact: true });
  await expect(point).toBeVisible();
  const p = (await point.boundingBox())!;
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(drawing).toContainText("Trykk på kartet der punktet skal være.");
});
