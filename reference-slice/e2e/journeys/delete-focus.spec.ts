import { test, expect } from "@playwright/test";
import { boot, openView, addTask, editor, taskRows, planRegion } from "./helpers.ts";

// GC-UX-303 (P1): after Delete, focus went to <body> and the Undo notice vanished after ≈1.4 s.
test("delete moves focus to the next row, Undo stays reachable and restores in place", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  for (const title of ["Alfa", "Bravo", "Charlie"]) await addTask(page, title);
  await planRegion(page).getByRole("button", { name: "Bravo", exact: true }).click();
  const sl=editor(page).getByRole("button", { name: "Slett", exact: true }); const sb=await sl.boundingBox();
  await sl.click(); const t0=Date.now();
  const probe=async(tag:string)=>console.log("DIAG",tag,Date.now()-t0,JSON.stringify(sb),JSON.stringify(await page.evaluate(()=>{const t=document.querySelector(".toast");return t?{r:t.getBoundingClientRect().toJSON(),hover:t.matches(":hover"),cls:t.className,focus:document.activeElement?.textContent}:null;})));
  await probe("after-click");
  await expect(editor(page)).toHaveCount(0);
  // Focus lands on the next row's main button, not the page body.
  await expect(page.locator(":focus")).toHaveAttribute("data-item-row", /.+/);
  await expect(page.locator(":focus")).toHaveText("Charlie");
  // The polite announcer says what happened; the notice itself does not steal focus.
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Bravo» er slettet.");
  const undo = page.locator(".toast").getByRole("button", { name: "Angre", exact: true });
  await probe("before-wait"); await page.waitForTimeout(4000); await probe("4s"); await page.waitForTimeout(4000); await probe("8s");
  await expect(undo).toBeVisible();
  await undo.focus();
  await page.waitForTimeout(3000); // paused while focused, even past 10 s in total
  await expect(undo).toBeVisible();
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
