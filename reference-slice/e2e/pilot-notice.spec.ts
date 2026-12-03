import { test, expect } from "@playwright/test";

test("about information is bilingual, read-only and has build metadata", async ({ page }) => {
  const accountRequests: string[] = [];
  page.on("request", request => {
    if (/\/api\/(auth|account|workspaces)(\/|$)/.test(new URL(request.url()).pathname)) accountRequests.push(request.url());
  });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const before = await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    return [await db.items.toArray(), await db.outbox.toArray(), await db.recovery.toArray()];
  });
  const gear = page.getByRole("button", { name: "Innstillinger" });
  await gear.click();
  const settings = page.getByRole("dialog", { name: "Innstillinger" });
  await settings.getByText("Om Green Core",{exact:true}).click();
  await expect(settings.getByText(/Green Core er laget for lokal innsats/)).toBeVisible();
  await expect(settings.locator(".about-build")).toContainText(/Versjon \d+\.\d+\.\d+/);
  await expect(settings.locator(".about-build time")).toHaveAttribute("datetime",/^\d{4}-\d{2}-\d{2}$/);
  await expect(settings.getByText("Personvern og deltakelse (utkast)",{exact:true})).toHaveCount(0);
  await expect(settings.getByRole("checkbox")).toHaveCount(0);
  expect(await settings.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await settings.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(settings).toHaveCount(0);
  await expect(gear).toBeFocused();
  await gear.click();
  await page.getByRole("combobox",{name:"Språk",exact:true}).selectOption("en");
  const english=page.getByRole("dialog",{name:"Settings"});
  if(!await english.getByText(/Built for community response/).isVisible())await english.getByText("About Green Core",{exact:true}).click();
  await expect(english.getByText(/Built for community response/)).toBeVisible();
  await expect(english.locator(".about-build")).toContainText("Last updated");
  await expect(english.getByText("Personvern og deltakelse (utkast)",{exact:true})).toHaveCount(0);
  await english.getByRole("button",{name:"Close",exact:true}).click();
  expect(accountRequests).toEqual([]);
  expect(await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    return [await db.items.toArray(), await db.outbox.toArray(), await db.recovery.toArray()];
  })).toEqual(before);
});
