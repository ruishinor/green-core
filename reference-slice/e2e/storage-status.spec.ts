import { test, expect } from "@playwright/test";

test("storage status distinguishes local estimate, persistence and backup reminder", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), "estimate", { configurable: true, value: async () => ({
      usage: 12 * 1048576, quota: 100 * 1048576,
    }) });
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), "persisted", { configurable: true, value: async () => true });
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const open = () => page.getByRole("button", { name: "Lagringsstatus" }).click();
  const details = page.getByRole("dialog", { name: "Lagringsstatus" });
  await open();
  expect(await page.evaluate(() => navigator.storage.estimate())).toEqual({ usage: 12 * 1048576, quota: 100 * 1048576 });
  await expect(details.getByText(/Ca\. 12 MiB brukt av en anslått kvote på 100 MiB/)).toBeVisible();
  await expect(details.getByText(/Gjelder hele nettstedet/)).toBeVisible();
  await expect(details.getByText(/Det er ikke en sikkerhetskopi/)).toBeVisible();
  await expect(details.getByText(/Ta vare på arbeidet/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("navigation", { name: "Arbeidsflatevisninger" }).getByRole("button", { name: "Liste", exact: true }).click();
  await page.getByRole("button", { name: "Legg til notat" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Lukk", exact: true }).click();
  await open();
  await expect(details.getByText(/Ta vare på arbeidet/)).toBeVisible();
});

test("rejected storage estimate does not imply zero usage or guaranteed capacity", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), "estimate", { configurable: true, value: async () => { throw new Error("fixture denied"); } });
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), "persisted", { configurable: true, value: async () => false });
    Object.defineProperty(Object.getPrototypeOf(navigator.storage), "persist", { configurable: true, value: async () => false });
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("button", { name: "Lagringsstatus" }).click();
  const details = page.getByRole("dialog", { name: "Lagringsstatus" });
  expect(await page.evaluate(async () => { try { await navigator.storage.estimate(); return false; } catch (error) { return error instanceof Error && error.message === "fixture denied"; } })).toBe(true);
  await expect(details.getByText("Anslag for lagringsplass er ikke tilgjengelig.")).toBeVisible();
  await expect(details.getByText(/Nettleseren kan slette lokale data/)).toBeVisible();
  await expect(details.getByText(/anslått kvote/)).toHaveCount(0);
});
