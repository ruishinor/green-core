import { test, expect } from "@playwright/test";

test("language changes live, preserves map identity and survives reload", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.evaluate(() => { (window as any).__originalMap = (window as any).__gc.core.map; });
  await page.getByRole("button",{name:"Innstillinger"}).click();
  await page.getByRole("combobox",{name:"Språk"}).selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await expect(page.getByRole("combobox",{name:"Language"})).toHaveValue("en");
  await page.getByRole("button",{name:"Close",exact:true}).click();
  await expect(page.getByRole("button",{name:"Zoom in",exact:true})).toBeVisible();
  expect(await page.evaluate(() => (window as any).__originalMap === (window as any).__gc.core.map)).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await page.getByRole("button",{name:"Settings"}).click();
  await page.getByRole("combobox",{name:"Language"}).selectOption("nb");
  await expect(page.locator("html")).toHaveAttribute("lang","nb");
  await page.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect(page.getByRole("button",{name:"Innstillinger"})).toBeVisible();
});
