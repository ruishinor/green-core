import { test, expect } from "@playwright/test";
import { boot, openView, editor, planRegion, taskTitles, storedCount, reload } from "./helpers.ts";

// GC-UX-301 (P0) and GC-UX-307: Add created a committed blank record, typing committed
// without Save, and every Save opened a blocking dialog.
test("J-1: Add then Close creates nothing; Save writes one create and needs no dialog", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  const add = planRegion(page).getByRole("button", { name: "Legg til oppgave" });
  await add.click();
  await expect(editor(page).getByRole("textbox", { name: "Tittel" })).toBeFocused();
  await editor(page).getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(add).toBeFocused();
  expect(await storedCount(page, "items")).toBe(0);

  await add.click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Ikke lagret ennå");
  await page.waitForTimeout(1500); // longer than any journal delay
  expect(await storedCount(page, "items")).toBe(0);
  expect(await storedCount(page, "outbox")).toBe(0);

  // Leaving with unsaved text asks first; Keep editing is the default.
  await editor(page).getByRole("button", { name: "Lukk", exact: true }).click();
  const prompt = page.getByRole("alertdialog", { name: "Forkaste endringene?" });
  await expect(prompt).toBeVisible();
  await expect(prompt.getByRole("button", { name: "Fortsett å redigere" })).toBeFocused();
  await prompt.getByRole("button", { name: "Fortsett å redigere" }).click();
  await expect(editor(page).getByRole("textbox", { name: "Tittel" })).toHaveValue("Ikke lagret ennå");

  await editor(page).getByRole("textbox", { name: "Notat" }).fill("Med notat");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(editor(page)).toHaveCount(0);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Ikke lagret ennå» er lagt til.");
  await expect(page.locator(":focus")).toHaveText("Ikke lagret ennå");
  const ops = await page.evaluate(async () => (await (window as any).__gcWorkspace.db.outbox.toArray()).map((o: any) => ({ type: o.op.type, title: o.op.fields?.title, note: o.op.fields?.note })));
  expect(ops).toEqual([{ type: "create", title: "Ikke lagret ennå", note: "Med notat" }]);
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.drafts.toArray()).length)).toBe(0);
});

test("J-1: discarding an edit leaves the stored record unchanged", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Original");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  const before = await page.evaluate(async () => JSON.stringify(await (window as any).__gcWorkspace.db.items.toArray()));
  await planRegion(page).getByRole("button", { name: "Original", exact: true }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Endret");
  await page.waitForTimeout(800);
  await editor(page).getByRole("button", { name: "Lukk", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Forkast endringer" }).click();
  await expect(editor(page)).toHaveCount(0);
  expect(await page.evaluate(async () => JSON.stringify(await (window as any).__gcWorkspace.db.items.toArray()))).toBe(before);
  await expect(taskTitles(page)).toHaveText(["Original"]);
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.drafts.toArray()).length)).toBe(0);
});

test("J-10: an interrupted edit is offered for recovery without being committed", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Vann");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await planRegion(page).getByRole("button", { name: "Vann", exact: true }).click();
  await editor(page).getByRole("textbox", { name: "Notat" }).fill("Tre kanner i boden");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.drafts.toArray()).length)).toBe(1);
  page.on("dialog", dialog => void dialog.accept()); // the browser's own leave-page prompt
  await reload(page, "plan");
  // Not committed, but visible as unsaved, and offered on open.
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].note)).toBe("");
  const row = planRegion(page).locator(".task-row").filter({ hasText: "Vann" });
  await expect(row.getByText("Ulagrede endringer")).toBeVisible();
  await row.locator("[data-item-row]").click();
  await expect(editor(page).getByText(/Du har ulagrede endringer fra/)).toBeVisible();
  await editor(page).getByRole("button", { name: "Gjenopprett" }).click();
  await expect(editor(page).getByRole("textbox", { name: "Notat" })).toHaveValue("Tre kanner i boden");
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].note)).toBe("");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0].note)).toBe("Tre kanner i boden");
  await expect(row.getByText("Ulagrede endringer")).toHaveCount(0);
});

test("J-10: an unsaved new item survives reload as a draft and can be restored or discarded", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Halvferdig");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.drafts.toArray()).length)).toBe(1);
  page.on("dialog", dialog => void dialog.accept());
  await reload(page, "plan");
  expect(await storedCount(page, "items")).toBe(0);
  const unsaved = planRegion(page).getByRole("region", { name: "Ulagrede nye elementer" }).or(planRegion(page).locator(".unsaved-new"));
  await expect(unsaved).toContainText("Halvferdig");
  await unsaved.getByRole("button", { name: "Gjenopprett" }).click();
  await expect(editor(page).getByRole("textbox", { name: "Tittel" })).toHaveValue("Halvferdig");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(taskTitles(page)).toHaveText(["Halvferdig"]);
  await expect(planRegion(page).locator(".unsaved-new")).toHaveCount(0);
});

test("D-12: ordinary editor shows title, note, status and keeps the rest under More details", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = editor(page);
  await expect(sheet.getByRole("textbox", { name: "Tittel" })).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toBeVisible();
  await expect(sheet.getByRole("radiogroup", { name: "Oppgavestatus" })).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Navn eller referanse (valgfritt)" })).toBeHidden();
  await expect(sheet.getByRole("button", { name: /Kopier/ })).toHaveCount(0);
  await sheet.getByText("Flere detaljer").click();
  await sheet.getByRole("textbox", { name: "Navn eller referanse (valgfritt)" }).fill("Ola N.");
  await sheet.getByRole("combobox", { name: "Prioritet" }).selectOption("high");
  await expect(sheet.locator(".more-details-summary")).toHaveText("Navn eller referanse: Ola N. · Prioritet: Høy");
});

// The heading fallback is intentional only if the committed record is filtered out.
test("J-1: a saved task excluded by the active Plan filter returns focus to the heading", async ({ page }) => {
  await boot(page);
  await openView(page, "plan");
  const plan = planRegion(page);
  // The filter only appears after the first task exists.
  await plan.getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Første oppgave");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(plan.getByRole("button", { name: "Første oppgave", exact: true })).toBeFocused();
  const filter = plan.getByRole("combobox", { name: "Filtrer oppgavestatus" });
  await filter.selectOption("done");
  await plan.getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Ny åpen oppgave");
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(plan.getByRole("heading", { name: "Plan", exact: true })).toBeFocused();
  await expect(plan.getByRole("button", { name: "Ny åpen oppgave", exact: true })).toHaveCount(0);
  await filter.focus(); // selectOption does not itself move keyboard focus.
  await expect(filter).toBeFocused();
  await filter.selectOption("all");
  await expect(plan.getByRole("button", { name: "Ny åpen oppgave", exact: true })).toBeVisible();
  await expect(filter).toBeFocused();
});
