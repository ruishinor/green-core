import { expect, type Page } from "@playwright/test";
// Built-in suggestions live in Plan › Maler (one place, owner feedback 4 Dec 2026).
export async function openSuggestion(page: Page, name: string) {
  await page.getByRole("region", { name: "Plan" }).getByRole("button", { name: /^Maler/ }).click();
  await page.getByRole("menuitem", { name: "Bruk en mal …" }).click();
  const dialog = page.locator("dialog.templates-dialog");
  await dialog.locator(`[data-suggestion='${name}']`).getByRole("button", { name: "Bruk", exact: true }).click();
  return dialog;
}
export async function applySuggestion(page: Page, name: string, untick: string[] = []) {
  const dialog = await openSuggestion(page, name);
  for (const title of untick) await dialog.getByRole("checkbox", { name: title }).uncheck();
  await dialog.getByRole("button", { name: /^Legg til \d+$/ }).click();
  await expect(dialog).toHaveCount(0);
}
