import { test, expect } from "@playwright/test";
import { boot, openView, addTask, taskTitles, reload, PERSPECTIVES } from "./helpers.ts";

// GC-UX-302 (P0): order changed on every reload because IndexedDB returned rows by random UUID.
test("tasks keep creation order after reload, in Plan and List", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  const titles = ["Alfa", "Bravo", "Charlie", "Delta", "Echo"];
  for (const title of titles) await addTask(page, title);
  await expect(taskTitles(page)).toHaveText(titles);
  for (let n = 0; n < 2; n++) {
    await reload(page, "plan");
    await expect(taskTitles(page)).toHaveText(titles);
  }
  await openView(page, "list");
  const list = page.getByRole("region", { name: PERSPECTIVES.list });
  await expect(list.locator(".map-link-row .row-title > span:first-child")).toHaveText(titles);
});
