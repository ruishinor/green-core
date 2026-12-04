import { test, expect } from "@playwright/test";
import { boot, openView, addTask, planRegion } from "./helpers.ts";

// J-2 (handbook Part 2): change task status repeatedly without opening the editor.
// Each change commits at once, is announced, and offers Undo for 10 s.
test("J-2: the square marks done and back, announces it, and Undo restores the earlier status", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Sjekk vann");
  const row = planRegion(page).locator(".task-row").filter({ hasText: "Sjekk vann" });
  const square = row.getByRole("button", { name: "Merk «Sjekk vann» som gjort" });
  await square.click();
  await expect(row).toHaveAttribute("data-task-status", "done");
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Sjekk vann» er merket som gjort.");
  const notice = page.locator(".toast").filter({ hasText: "«Sjekk vann» er merket som gjort." });
  await expect(notice).toBeVisible();
  // The notice sits next to the task it is about (owner feedback, 4 Dec 2026).
  const [rowBox, noticeBox] = [await row.boundingBox(), await notice.boundingBox()];
  expect(Math.abs((noticeBox!.y + noticeBox!.height / 2) - (rowBox!.y + rowBox!.height / 2))).toBeLessThan(90);
  // The notice does not take focus; focus stays on the square.
  await expect(row.locator(".task-status-toggle")).toBeFocused();
  await notice.getByRole("button", { name: "Angre" }).click();
  await expect(row).toHaveAttribute("data-task-status", "open");
  await expect(notice).toHaveCount(0);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Sjekk vann» er merket som ikke gjort.");
  const ops = await page.evaluate(async () => (await (window as any).__gcWorkspace.db.outbox.toArray()).map((o: any) => o.op.type));
  expect(ops[0]).toBe("create");
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].workStatus)).toBe("open");
});

test("J-2: the row menu cancels a task and the square reopens it", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Lad hodelykt");
  const row = planRegion(page).locator(".task-row").filter({ hasText: "Lad hodelykt" });
  await row.getByRole("button", { name: "Valg for «Lad hodelykt»" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Merk som avbrutt"]);
  await expect(row.getByRole("button", { name: "Rediger: Lad hodelykt" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Merk som avbrutt" }).click();
  await expect(row).toHaveAttribute("data-task-status", "cancelled");
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Lad hodelykt» er merket som avbrutt.");
  await row.getByRole("button", { name: "Gjenåpne «Lad hodelykt»" }).click();
  await expect(row).toHaveAttribute("data-task-status", "open");
});

test("D-04: a stored Started task is shown as not done with a Started word, and the square marks it done", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Pakk vann");
  await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    const [item] = await db.items.toArray();
    await db.items.put({ ...item, workStatus: "in_progress" });
  });
  await page.reload();
  await boot(page);
  await openView(page, "plan");
  const row = planRegion(page).locator(".task-row").filter({ hasText: "Pakk vann" });
  await expect(row.locator(".task-status-text")).toHaveText("Påbegynt");
  await row.getByRole("button", { name: "Merk «Pakk vann» som gjort" }).click();
  await expect(row).toHaveAttribute("data-task-status", "done");
});
