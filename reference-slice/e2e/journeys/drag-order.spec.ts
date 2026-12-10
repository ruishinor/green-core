import { test, expect } from "@playwright/test";
import { boot, openView, addTask, planRegion, taskTitles, taskRows } from "./helpers.ts";

// C-06 / J-3: drag by the handle with mouse or keyboard; the order is saved and announced.
test("J-3: dragging a task by its handle reorders the list and survives reload", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("mobile"), "Pointer drag runs on desktop; touch drag needs a device session");
  await boot(page);
  await openView(page, "plan");
  for (const title of ["Pakk vann", "Lad hodelykt", "Sjekk veimeldinger"]) await addTask(page, title);
  const handle = (title: string) => planRegion(page).getByRole("button", { name: `Dra for å flytte «${title}»` });
  // Mouse drag: the last task onto the top of the first.
  const from = await handle("Sjekk veimeldinger").boundingBox();
  const to = await taskRows(page).first().boundingBox();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  await page.mouse.move(from!.x + 10, from!.y - 10, { steps: 4 });
  await page.mouse.move(to!.x + to!.width / 2, to!.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(taskTitles(page)).toHaveText(["Sjekk veimeldinger", "Pakk vann", "Lad hodelykt"]);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Sjekk veimeldinger» er flyttet til plass 1 av 3.");
  // Keyboard drag: Enter on the handle, arrow down to a drop position, Enter.
  await handle("Pakk vann").focus();
  await page.keyboard.press("Enter");
  // Wait for each step of the keyboard drag so the test does not outrun the drag session under load.
  await expect(taskRows(page).filter({ hasText: "Pakk vann" })).toHaveAttribute("data-dragging", "true");
  const position = () => planRegion(page).locator(".task-drop-indicator").evaluateAll(els => els.findIndex(el => el.hasAttribute("data-drop-target")));
  const indicators = planRegion(page).locator(".task-drop-indicator");
  const active = planRegion(page).locator(".task-drop-indicator[data-drop-target]").getByRole("button");
  // The initial target can settle asynchronously. An increasing ordinal alone
  // does not prove that the selected target is after the last task.
  await expect.poll(position).toBeGreaterThanOrEqual(0);
  await expect(active).toBeFocused();
  const last = (await indicators.count()) - 1;
  for (let step = 0; step < last && (await position()) < last; step++) {
    const previous = await position();
    await page.keyboard.press("ArrowDown");
    await expect.poll(position).toBeGreaterThan(previous);
    await expect(active).toBeFocused();
  }
  await expect(active).toHaveAttribute("aria-label", "Sett inn etter Lad hodelykt");
  await page.keyboard.press("Enter");
  await expect(taskTitles(page)).toHaveText(["Sjekk veimeldinger", "Lad hodelykt", "Pakk vann"]);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Pakk vann» er flyttet til plass 3 av 3.");
  await page.reload();
  await boot(page);
  await openView(page, "plan");
  await expect(taskTitles(page)).toHaveText(["Sjekk veimeldinger", "Lad hodelykt", "Pakk vann"]);
  // No handles inside a filtered list.
  await planRegion(page).getByRole("combobox", { name: "Filtrer oppgavestatus" }).selectOption("open");
  await expect(planRegion(page).getByRole("button", { name: /^Dra for å flytte/ })).toHaveCount(0);
});

test("every draggable task row keeps a Move up / Move down alternative (SC 2.5.7)", async ({ page }, info) => {
  await boot(page);
  await openView(page, "plan");
  for (const title of ["A", "B"]) await addTask(page, title);
  await expect(planRegion(page).getByRole("grid", { name: "Plan" })).toBeVisible();
  for (const title of ["A", "B"]) {
    await expect(planRegion(page).getByRole("button", { name: `Dra for å flytte «${title}»` })).toBeVisible();
    await taskRows(page).filter({ hasText: title }).getByRole("button", { name: `Valg for «${title}»` }).click();
    await expect(page.getByRole("menuitem", { name: title === "A" ? "Flytt ned" : "Flytt opp" })).toBeVisible();
    await page.keyboard.press("Escape");
  }
  await planRegion(page).screenshot({ path: `e2e-artifacts/plan-drag-handles-${info.project.name}.png` });
});
