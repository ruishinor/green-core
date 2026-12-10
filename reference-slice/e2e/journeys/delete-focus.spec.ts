import { test, expect, type Page } from "@playwright/test";
import { boot, openView, addTask, editor, taskRows, planRegion } from "./helpers.ts";

// GC-UX-303 (P1): after Delete, focus went to <body> and the Undo notice vanished after ≈1.4 s.
test("delete moves focus to the next row, Undo stays reachable and restores in place", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  for (const title of ["Alfa", "Bravo", "Charlie"]) await addTask(page, title);
  await planRegion(page).getByRole("button", { name: "Bravo", exact: true }).click();
  await editor(page).getByRole("button", { name: "Slett", exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  // Focus lands on the next row's main button, not the page body.
  await expect(page.locator(":focus")).toHaveAttribute("data-item-row", /.+/);
  await expect(page.locator(":focus")).toHaveText("Charlie");
  // The polite announcer says what happened; the notice itself does not steal focus.
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Bravo» er slettet.");
  const undo = page.locator(".toast").getByRole("button", { name: "Angre", exact: true });
  // The real pointer journey checks the interaction immediately. Timing is
  // exercised separately on the browser clock, not from the end of these
  // assertions (GC-PROD-11: that consumed the remaining notice lifetime).
  await expect(undo).toBeVisible();
  await undo.focus();
  await expect(undo).toBeFocused();
  await undo.press("Enter");
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(taskRows(page).locator("[id^=task-title-]")).toHaveText(["Alfa", "Bravo", "Charlie"]);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Bravo» er gjenopprettet.");
});

test("deleting the last remaining row focuses the Plan heading", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Eneste");
  await planRegion(page).getByRole("button", { name: "Eneste", exact: true }).click();
  await editor(page).getByRole("button", { name: "Slett", exact: true }).click();
  await expect(page.locator(":focus")).toHaveText("Plan");
  await expect(page.locator(":focus")).toHaveJSProperty("tagName", "H2");
});

/** Freeze browser time before deletion; real IndexedDB writes, React and DOM
 * interaction still run. Follow the existing local-mutations clock pattern.
 * Move the pointer outside the notice first so hover cannot mask expiry. */
async function timedDeletion(page: Page) {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Eneste");
  await planRegion(page).getByRole("button", { name: "Eneste", exact: true }).click();
  const remove = editor(page).getByRole("button", { name: "Slett", exact: true });
  await expect(remove).toBeVisible();
  await page.mouse.move(0, 0);
  const time = Date.now();
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 10_000);
  await remove.press("Enter");
  await expect(editor(page)).toHaveCount(0);
  const undo = page.locator(".toast").getByRole("button", { name: "Angre", exact: true });
  await expect(undo).toBeVisible();
  // Allow the two animation frames for focus transfer and the notice effect.
  await page.clock.runFor(100);
  await expect(page.locator(":focus")).toHaveText("Plan");
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Eneste» er slettet.");
  return undo;
}

test("Undo timing: focus suspends expiry and keyboard activation restores", async ({ page }) => {
  const undo = await timedDeletion(page);
  // Browser time, not runner time. These checks cannot spend the remaining
  // interval through Playwright polling, tracing or scheduling delays.
  await page.clock.fastForward(7900);
  await expect(undo).toBeVisible();
  await undo.focus();
  await expect(undo).toBeFocused();
  await page.clock.runFor(100);
  await page.clock.fastForward(3000);
  await expect(undo).toBeVisible();
  await undo.press("Enter");
  await page.clock.resume();
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(taskRows(page).locator("[id^=task-title-]")).toHaveText(["Eneste"]);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Eneste» er gjenopprettet.");
});

test("Undo timing: an unpaused notice expires and the deletion remains recoverable", async ({ page }) => {
  const undo = await timedDeletion(page);
  await page.clock.fastForward(7900);
  await expect(undo).toBeVisible();
  // Ten seconds plus the 100 ms effect/animation-frame allowance.
  await page.clock.fastForward(2100);
  await expect(page.locator(".toast")).toHaveCount(0);
  await page.clock.resume();
  await expect(taskRows(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Arbeidsområde og filer" }).click();
  await page.getByRole("menuitem", { name: "Slettede elementer" }).click();
  await expect(page.getByRole("button", { name: "Gjenopprett: Eneste" })).toBeVisible();
});
