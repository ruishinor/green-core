// Shared journey helpers (handbook Part 12). Journeys assert what a person
// experiences: order, focus, wording and what is stored, not implementation detail.
import { expect, type Page, type Locator } from "@playwright/test";

export const PERSPECTIVES = { map: "Kart", list: "Liste", plan: "Plan", brief: "Oversikt", library: "Ressurser" } as const;

export async function boot(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
}
export function perspectiveNav(page: Page): Locator {
  return page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
}
export async function openView(page: Page, view: keyof typeof PERSPECTIVES) {
  const nav = perspectiveNav(page);
  const tab = nav.getByRole("tab", { name: PERSPECTIVES[view], exact: true });
  const target = (await tab.count()) ? tab : nav.getByRole("button", { name: PERSPECTIVES[view], exact: true });
  await target.click();
}
export const planRegion = (page: Page) => page.getByRole("region", { name: "Plan" });
export const editor = (page: Page) => page.getByRole("region", { name: "Valgt objekt" });
export const taskRows = (page: Page) => planRegion(page).locator(".task-row");
export const taskTitles = (page: Page) => taskRows(page).locator("[id^=task-title-]");

/** Create a task through the ordinary editor and close it. */
export async function addTask(page: Page, title: string) {
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = editor(page);
  await sheet.getByRole("textbox", { name: "Tittel" }).fill(title);
  await saveAndClose(page);
  await expect(taskTitles(page).filter({ hasText: title })).toHaveCount(1);
}
/** Save the open editor and close it, whichever save feedback model is active. */
export async function saveAndClose(page: Page) {
  const sheet = editor(page);
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  const ok = page.locator("dialog[open]").getByRole("button", { name: "OK", exact: true });
  if (await ok.isVisible().catch(() => false)) await ok.click();
  if (await sheet.isVisible()) await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(sheet).toHaveCount(0);
}
export async function storedCount(page: Page, table: "items" | "outbox") {
  return page.evaluate(async name => (await (window as any).__gcWorkspace.db[name].toArray()).filter((r: any) => !r.deleted).length, table);
}
export async function reload(page: Page, view: keyof typeof PERSPECTIVES) {
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await openView(page, view);
}
