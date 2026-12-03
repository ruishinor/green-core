import { test, expect } from "@playwright/test";
import { boot, openView, addTask, planRegion, taskTitles } from "./helpers.ts";

// J-3 (handbook Part 2): put tasks in the order you would do them; the order survives reload.
test("J-3: Move up, down and to top persist the manual order and announce the position", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  for (const title of ["Pakk vann", "Lad hodelykt", "Sjekk veimeldinger"]) await addTask(page, title);
  await expect(taskTitles(page)).toHaveText(["Pakk vann", "Lad hodelykt", "Sjekk veimeldinger"]);
  const menu = (title: string) => planRegion(page).locator(".task-row").filter({ hasText: title }).getByRole("button", { name: `Valg for «${title}»` });
  await menu("Sjekk veimeldinger").click();
  await page.getByRole("menuitem", { name: "Flytt øverst" }).click();
  await expect(taskTitles(page)).toHaveText(["Sjekk veimeldinger", "Pakk vann", "Lad hodelykt"]);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Sjekk veimeldinger» er flyttet til plass 1 av 3.");
  await menu("Pakk vann").click();
  await page.getByRole("menuitem", { name: "Flytt ned" }).click();
  await expect(taskTitles(page)).toHaveText(["Sjekk veimeldinger", "Lad hodelykt", "Pakk vann"]);
  await menu("Lad hodelykt").click();
  await page.getByRole("menuitem", { name: "Flytt opp" }).click();
  await expect(taskTitles(page)).toHaveText(["Lad hodelykt", "Sjekk veimeldinger", "Pakk vann"]);
  // The first task cannot move up; Move up and Move to top are not offered.
  await menu("Lad hodelykt").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Rediger", "Flytt ned", "Merk som avbrutt"]);
  await page.keyboard.press("Escape");
  const keys = await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).map((i: any) => i.sortKey));
  expect(keys.every((k: unknown) => typeof k === "string")).toBe(true);
  await page.reload();
  await boot(page);
  await openView(page, "plan");
  await expect(taskTitles(page)).toHaveText(["Lad hodelykt", "Sjekk veimeldinger", "Pakk vann"]);
  await openView(page, "list");
  await expect(page.getByRole("region", { name: "Liste" }).locator("[data-item-row]")).toHaveText([/Lad hodelykt/, /Sjekk veimeldinger/, /Pakk vann/]);
  // Moving is offered only for the whole list, not inside a filter.
  await openView(page, "plan");
  await planRegion(page).getByRole("combobox", { name: "Filtrer oppgavestatus" }).selectOption("open");
  await menu("Sjekk veimeldinger").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Rediger", "Merk som avbrutt"]);
});
