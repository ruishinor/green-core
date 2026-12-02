import { test, expect } from "@playwright/test";

test("language changes live, preserves map identity and survives reload", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.evaluate(() => { (window as any).__originalMap = (window as any).__gc.core.map; });
  await page.getByRole("button",{name:"Innstillinger"}).click();
  await page.getByRole("combobox",{name:"Språk"}).selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await expect(page.getByRole("combobox",{name:"Language"})).toHaveValue("en");
  await page.getByRole("dialog",{name:"Settings"}).getByRole("button",{name:"Close",exact:true}).filter({hasText:/^Close$/}).click();
  await expect(page.getByRole("dialog",{name:"Settings"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Zoom in",exact:true})).toBeVisible();
  expect(await page.evaluate(() => (window as any).__originalMap === (window as any).__gc.core.map)).toBe(true);
  await page.getByRole("button",{name:"More",exact:true}).click();
  await page.getByRole("menuitem",{name:"Deleted items",exact:true}).click();
  const deleted = page.getByRole("dialog",{name:"Deleted items"});
  await expect(deleted.getByText("No deleted items.")).toBeVisible();
  await deleted.getByRole("button",{name:"Close",exact:true}).click();
  await expect(deleted).toHaveCount(0);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  await page.getByRole("button",{name:"Settings"}).click();
  await page.getByRole("combobox",{name:"Language"}).selectOption("nb");
  await expect(page.locator("html")).toHaveAttribute("lang","nb");
  await page.getByRole("dialog",{name:"Innstillinger"}).getByRole("button",{name:"Lukk",exact:true}).filter({hasText:/^Lukk$/}).click();
  await expect(page.getByRole("dialog",{name:"Innstillinger"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Innstillinger"})).toBeVisible();
});
