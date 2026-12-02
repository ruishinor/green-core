import { test, expect } from "@playwright/test";

test("pilot notice is a local bilingual draft, not an enrolment or consent flow", async ({ page }) => {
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
  await settings.getByText("Personvern og deltakelse (utkast)", { exact: true }).click();
  await expect(settings.getByText("Pilotgruppen er ikke åpen ennå.", { exact: false })).toBeVisible();
  await settings.getByText("Når jeg forlater gruppen", { exact: true }).click();
  await expect(settings.getByText("Kopier som er lastet ned", { exact: false })).toBeVisible();
  await settings.getByLabel("Språk i utkastet").selectOption("en");
  await expect(settings.getByText("Privacy and participation (draft)", { exact: true })).toBeVisible();
  await expect(settings.getByText("It is not an agreement you are accepting.", { exact: false })).toBeVisible();
  await settings.getByText("Before we start", { exact: true }).click();
  await expect(settings.getByText("does not collect answers", { exact: false })).toBeVisible();
  await expect(settings.getByRole("checkbox")).toHaveCount(0);
  expect(await settings.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await settings.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(settings).toHaveCount(0);
  await expect(gear).toBeFocused();
  await gear.click();
  await page.getByRole("combobox",{name:"Språk",exact:true}).selectOption("en");
  const english=page.getByRole("dialog",{name:"Settings"});
  await expect(english.getByText("Privacy and participation (draft)",{exact:true})).toBeVisible();
  await expect(english.getByText("Personvern og deltakelse (utkast)",{exact:true})).toHaveCount(0);
  await english.getByRole("button",{name:"Close",exact:true}).click();
  expect(accountRequests).toEqual([]);
  expect(await page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db;
    return [await db.items.toArray(), await db.outbox.toArray(), await db.recovery.toArray()];
  })).toEqual(before);
});
