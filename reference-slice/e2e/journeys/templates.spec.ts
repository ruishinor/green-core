import { test, expect, type Page } from "@playwright/test";
import { boot, openView, addTask, planRegion, taskTitles } from "./helpers.ts";

// J-5 and WP-C4 (handbook Part 5, owner decision O-4). Synthetic data only.
async function templatesMenu(page: Page, item: "Bruk en mal …" | "Lagre som mal …") {
  await planRegion(page).getByRole("button", { name: /^Maler/ }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

test("J-5: save tasks as a template with Who to contact, apply it with duplicate skip, and edits never change earlier tasks", async ({ page }) => {
  await boot(page);
  // A contact can be used in templates only after it is switched on in Resources (O-4).
  await openView(page, "library");
  const library = page.getByRole("region", { name: "Ressurser" });
  await library.getByRole("button",{name:"Legg til privat sted eller kontakt"}).click();
  await library.getByLabel("Type",{exact:true}).selectOption("contact");
  await library.getByLabel("Kort navn").fill("Nabo Kari");
  await library.getByLabel("Avtalt kontaktmåte (valgfritt)").fill("SMS 400 00 000");
  await library.getByRole("button", { name: "Lagre", exact: true }).click();
  await library.locator("summary", { hasText: "Bruk i maler" }).click();
  await library.getByRole("checkbox", { name: /Nabo Kari/ }).check();
  await expect.poll(() => page.evaluate(async () => {
    const dbs = await indexedDB.databases(); return dbs.some(d => d.name?.includes("preparedness-personal"));
  })).toBe(true);

  await openView(page, "plan");
  for (const title of ["Pakk vann", "Lad hodelykt"]) await addTask(page, title);
  await templatesMenu(page, "Lagre som mal …");
  const d = page.locator("dialog.templates-dialog");
  await expect(d.getByRole("heading", { name: "Ny mal" })).toBeFocused();
  // Both tasks are preselected; Add selected turns them into entries.
  await d.getByRole("button", { name: "Legg til valgte" }).click();
  await d.getByRole("textbox", { name: "Navn på malen" }).fill("Hytteturen");
  const water = d.locator(".template-entry").filter({ has: page.locator("input[value='Pakk vann']") });
  await water.getByRole("checkbox", { name: /Nabo Kari/ }).check();
  await d.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(d.getByRole("status")).toHaveText("Malen «Hytteturen» er lagret.");
  await expect(d.locator("[data-template='Hytteturen']")).toContainText("2 elementer");
  // The template holds no contact details; only a device-only link id.
  const stored = await page.evaluate(async () => JSON.stringify(await (window as any).__gcWorkspace.db.templates.toArray()));
  expect(stored).not.toContain("Kari");
  expect(stored).not.toContain("400 00 000");

  // Apply: open tasks with the same title are unticked and marked.
  await d.locator("[data-template='Hytteturen']").getByRole("button", { name: "Bruk" }).click();
  await expect(d.getByRole("heading", { name: "Bruk «Hytteturen»" })).toBeFocused();
  await expect(d.locator(".template-preview-row[data-duplicate]")).toHaveCount(2);
  await expect(d.getByText("Finnes allerede i planen")).toHaveCount(2);
  await expect(d.getByText(/Bare på denne enheten: Nabo Kari/)).toBeVisible();
  await d.getByRole("checkbox", { name: "Pakk vann" }).check();
  await d.getByRole("button", { name: "Legg til 1" }).click();
  await expect(d).toHaveCount(0);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("1 lagt til fra malen.");
  await expect(taskTitles(page)).toHaveText(["Pakk vann", "Lad hodelykt", "Pakk vann"]);

  // The new task shows Who to contact from the device-only store.
  await openView(page, "map");
  const newest = await page.evaluate(async () => {
    const rows = await (window as any).__gcWorkspace.db.items.toArray();
    return rows.filter((r: any) => r.title === "Pakk vann").sort((a: any, b: any) => a.createdAt < b.createdAt ? 1 : -1)[0].id;
  });
  const links = await page.evaluate(async id => new Promise(resolve => {
    const req = indexedDB.open("green-core-preparedness-personal-v1");
    req.onsuccess = () => { const tx = req.result.transaction("taskLinks"); const get = tx.objectStore("taskLinks").get(id); get.onsuccess = () => { resolve(get.result); req.result.close(); }; };
  }), newest);
  expect(links).toMatchObject({ taskId: newest, contactIds: [expect.any(String)] });

  // Editing the template does not change tasks made from it.
  await openView(page, "plan");
  await templatesMenu(page, "Bruk en mal …");
  await d.locator("[data-template='Hytteturen']").getByRole("button", { name: "Rediger" }).click();
  await d.locator(".template-entry").first().getByRole("textbox", { name: "Tittel" }).fill("Pakk vann og ved");
  await d.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(d.getByRole("status")).toHaveText("Malen «Hytteturen» er lagret.");
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.templates.toArray())[0].version)).toBe(2);
  await d.getByRole("button", { name: "Lukk" }).click();
  await expect(planRegion(page).getByRole("button", { name: /^Maler/ })).toBeFocused();
  await expect(taskTitles(page)).toHaveText(["Pakk vann", "Lad hodelykt", "Pakk vann"]);
});

test("Resources: Select all and Deselect all switch places and contacts on and off for templates", async ({ page }) => {
  await boot(page);
  await openView(page, "library");
  const library = page.getByRole("region", { name: "Ressurser" });
  for (const [label, method] of [["Kari", "SMS"], ["Ola", "Ring"]]) {
    await library.getByRole("button",{name:"Legg til privat sted eller kontakt"}).click();
    await library.getByLabel("Type",{exact:true}).selectOption("contact");
    await library.getByLabel("Kort navn").fill(label!);
    await library.getByLabel("Avtalt kontaktmåte (valgfritt)").fill(method!);
    await library.getByRole("button", { name: "Lagre", exact: true }).click();
    await expect(library.getByRole("status")).toBeVisible();
  }
  await library.locator("summary", { hasText: "Bruk i maler" }).click();
  await library.getByRole("button", { name: "Velg alle" }).click();
  await expect(library.locator(".template-eligibility").getByRole("checkbox")).toHaveCount(2);
  for (const box of await library.locator(".template-eligibility").getByRole("checkbox").all()) await expect(box).toBeChecked();
  await library.getByRole("button", { name: "Velg bort alle" }).click();
  for (const box of await library.locator(".template-eligibility").getByRole("checkbox").all()) await expect(box).not.toBeChecked();
});

for (const width of [390, 1280]) test(`templates dialog at ${width}px has no axe violations or overflow`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Widths are emulated on the desktop project");
  const { axeViolations, horizontalOverflow } = await import("../a11y/structure.ts");
  await page.setViewportSize({ width, height: 844 });
  await boot(page);
  await openView(page, "plan");
  await addTask(page, "Pakk vann");
  await templatesMenu(page, "Lagre som mal …");
  const d = page.locator("dialog.templates-dialog");
  await d.getByRole("button", { name: "Legg til valgte" }).click();
  await d.getByRole("textbox", { name: "Navn på malen" }).fill("Hytteturen");
  expect(await axeViolations(page)).toEqual([]);
  const overflow = await horizontalOverflow(page);
  expect(overflow.offenders).toEqual([]);
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.vw);
  await page.screenshot({ path: `e2e-artifacts/templates-editor-${width}.png` });
  await d.getByRole("button", { name: "Lagre", exact: true }).click();
  await d.locator("[data-template='Hytteturen']").getByRole("button", { name: "Bruk" }).click();
  expect(await axeViolations(page)).toEqual([]);
  await page.screenshot({ path: `e2e-artifacts/templates-apply-${width}.png` });
});
