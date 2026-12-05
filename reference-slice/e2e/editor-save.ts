import { expect, type Page } from "@playwright/test";

/** Save the open item editor (D-01: ordinary forms commit only on Save) and wait for it to close. */
export async function saveEditor(page: Page) {
  const editor = page.getByRole("region", { name: /^(Valgt element|Selected item)$/ });
  await editor.getByRole("button", { name: /^(Lagre|Save)$/ }).click();
  await expect(editor).toHaveCount(0);
}

/** Open an existing record's editor again from a Plan or List row. */
export async function reopenRow(page: Page, title: string | RegExp) {
  await page.locator("[data-item-row]").filter({ hasText: title }).first().click();
  await expect(page.getByRole("region", { name: /^(Valgt element|Selected item)$/ })).toBeVisible();
}

/** On the map, Save returns to the selection card; open the editor again from it. */
export async function editFromCard(page: Page) {
  const card = page.getByRole("region", { name: /^(Objektinformasjon|Item information)$/ });
  await card.getByRole("button", { name: /^(Rediger|Edit)$/ }).click();
  await expect(page.getByRole("region", { name: /^(Valgt element|Selected item)$/ })).toBeVisible();
}

/** Open "More details" (D-12) if it is closed; its open state is remembered per kind. */
export async function openMoreDetails(page: Page) {
  const details = page.getByRole("region", { name: /^(Valgt element|Selected item)$/ }).locator("details.more-details");
  if (!(await details.evaluate(el => (el as HTMLDetailsElement).open))) await details.locator("summary").click();
  await expect(details).toHaveAttribute("open", "");
}

/** After Save on the map, close the selection card it returns to (if any). */
export async function closeCardIfOpen(page: Page) {
  await expect(page.getByRole("region", { name: /^(Valgt element|Selected item)$/ })).toHaveCount(0);
  const card = page.getByRole("region", { name: /^(Objektinformasjon|Item information)$/ });
  if (await card.isVisible()) await card.getByRole("button", { name: /^(Lukk|Close)$/ }).click();
  await expect(card).toHaveCount(0);
}
