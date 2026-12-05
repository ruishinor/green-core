import { test, expect } from "@playwright/test";

// O-1 / C-04: the square toggles Not done ↔ Done; Cancelled comes only from the row menu.
test("Plan changes status without opening editor and retains state on failed write", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Plan", exact: true }).click();
  const plan = page.getByRole("region", { name: "Plan" });
  await plan.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Sjekk møteplass");
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  const stored = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0]?.workStatus);
  const row = plan.locator(".task-row").filter({ hasText: "Sjekk møteplass" });
  const square = row.locator(".task-status-toggle");
  await expect(row).toHaveAttribute("data-task-status", "open");
  await expect(row.locator(".task-status-text")).toHaveText("Ikke gjort");
  await expect(square).toHaveAccessibleName("Merk «Sjekk møteplass» som gjort");
  await square.click();
  await expect(row).toHaveAttribute("data-task-status", "done");
  await expect(square).toBeFocused();
  await expect(square).toHaveAccessibleName("Merk «Sjekk møteplass» som ikke gjort");
  const doneColor = await row.evaluate(el => getComputedStyle(el).backgroundColor);
  await expect(sheet).toHaveCount(0);
  await expect.poll(stored).toBe("done");
  // A second tap returns to Not done; it never cycles into Cancelled.
  await page.evaluate(() => { const db = (window as any).__gcWorkspace.db; (window as any).__gcOriginalTransaction = db.transaction; db.transaction = () => Promise.reject(new Error("synthetic write failure")); });
  await square.click();
  await expect(page.getByRole("status").filter({ hasText: "Endringen kunne ikke lagres" })).toBeVisible();
  await expect(row).toHaveAttribute("data-task-status", "done");
  await page.evaluate(() => { (window as any).__gcWorkspace.db.transaction = (window as any).__gcOriginalTransaction; });
  await square.click();
  await expect.poll(stored).toBe("open");
  await expect(row).toHaveAttribute("data-task-status", "open");
  // Cancel through the row menu.
  await row.getByRole("button", { name: "Valg for «Sjekk møteplass»" }).click();
  await page.getByRole("menuitem", { name: "Merk som avbrutt" }).click();
  await expect.poll(stored).toBe("cancelled");
  await expect(row).toHaveAttribute("data-task-status", "cancelled");
  await expect(row.locator(".task-status-text")).toHaveText("Avbrutt");
  expect(await row.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(doneColor);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Plan", exact: true }).click();
  await expect(row).toHaveAttribute("data-task-status", "cancelled");
  await expect(square).toHaveAccessibleName("Gjenåpne «Sjekk møteplass»");
  await square.focus();
  await page.keyboard.press("Space");
  await expect(row).toHaveAttribute("data-task-status", "open");
});

test("existing item kinds have distinct shape glyphs and visible kind labels", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  await page.getByRole("region", { name: "Valgt element" }).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).length)).toBe(1);
  // Synthetic second item, same style, for visual vocabulary rather than drawing qualification.
  await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    const [task] = await db.items.toArray();
    await db.items.add({ ...task, id: crypto.randomUUID(), kind: "point", title: "Testpunkt", workStatus: "none", geometry: { type: "Point", coordinates: [11.0496, 59.9556] } });
  });
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  const task = list.getByRole("button", { name: /Oppgave uten navn/ });
  const point = list.getByRole("button", { name: /Testpunkt/ });
  await expect(task.getByText("Oppgave", { exact: true })).toBeVisible();
  await expect(point.getByText("Punkt", { exact: true })).toBeVisible();
  const taskGlyph = task.locator('svg[data-kind="task"]'), pointGlyph = point.locator('svg[data-kind="point"]');
  await expect(taskGlyph).toBeVisible(); await expect(pointGlyph).toBeVisible();
  expect(await taskGlyph.innerHTML()).not.toBe(await pointGlyph.innerHTML());
  await expect(taskGlyph).toHaveAttribute("aria-hidden", "true");
});
