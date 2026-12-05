import { test, expect } from "@playwright/test";
test("one workspace supports task creation, status changes, list and local brief", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  const map = page.locator(".map");
  const credit = page.getByRole("link", { name: "© OpenStreetMap", exact: true });
  await expect(credit).toBeVisible();
  await expect(credit).toBeInViewport();
  await expect(credit).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  const canFocusMapControl = () => map.evaluate(el => {
    const control = el.querySelector<HTMLButtonElement>("button");
    if (!control) throw new Error("Map control missing");
    control.focus();
    return el.contains(document.activeElement);
  });
  await expect(map).toHaveJSProperty("inert", false);
  expect(await canFocusMapControl()).toBe(true);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await expect(map).toHaveJSProperty("inert", true);
  expect(await canFocusMapControl()).toBe(false);
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Kontroller møteplass");
  await sheet.getByRole("radiogroup", { name: "Oppgavestatus" }).getByText("Gjort", { exact: true }).click();
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Sjekk at alle har kommet fram.");
  await expect(credit).toBeInViewport();
  expect(await credit.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
  await page.screenshot({ path: `e2e-artifacts/plan-editor-${info.project.name}.png` });
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.note)).toBe("Sjekk at alle har kommet fram.");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Kontroller møteplass");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.workStatus)).toBe("done");
  await page.screenshot({ path: `e2e-artifacts/plan-${info.project.name}.png` });
  await page.getByRole("tab", { name: "Oversikt", exact: true }).click();
  const brief = page.getByRole("region", { name: "Oversikt" });
  await expect(brief.getByText("Kontroller møteplass")).toBeVisible();
  await expect(brief.getByText("Oppgave · Ikke bekreftet · Plan")).toHaveCount(0);
  await expect(brief.getByText("Gjort", { exact: true })).toBeVisible();
  const note = brief.getByText("Sjekk at alle har kommet fram.", { exact: true });
  await expect(note).not.toBeVisible();
  await brief.locator("summary").filter({ hasText: "Notat" }).click();
  await expect(note).toBeVisible();
  await expect(map).toHaveJSProperty("inert", true);
  expect(await canFocusMapControl()).toBe(false);
  await page.screenshot({ path: `e2e-artifacts/brief-${info.project.name}.png` });
  await page.getByRole("tab", { name: "Liste", exact: true }).click();
  await expect(map).toHaveJSProperty("inert", true);
  expect(await canFocusMapControl()).toBe(false);
  await expect(page.getByRole("region", { name: "Liste" }).getByText("Kontroller møteplass")).toBeVisible();
  await page.getByRole("tab", { name: "Kart", exact: true }).click();
  await expect(map).toHaveJSProperty("inert", false);
  expect(await canFocusMapControl()).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await expect(page.getByRole("region", { name: "Plan" }).getByText("Kontroller møteplass")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__gc.db.items.count())).toBe(1);
});


test("320 CSS pixel workspace supports long text and keyboard navigation without horizontal overflow", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    const original = CacheStorage.prototype.open;
    CacheStorage.prototype.open = function (name: string) {
      if (name.startsWith("gc-basemaps-v2-")) return Promise.reject(new DOMException("synthetic denial", "SecurityError"));
      return original.call(this, name);
    };
  });
  await page.goto("/");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "failed");
  const fits = async (selector: string) => {
    await expect.poll(() => page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  };
  const keyboard = async (button: ReturnType<typeof page.getByRole>) => {
    await button.focus();
    await expect(button).toBeFocused();
    await button.press("Enter");
  };
  await fits(".topbar");
  await expect(page.getByRole("button", { name: "Arbeidsområde og filer", exact: true })).toBeInViewport();
  await keyboard(page.getByRole("tab", { name: "Plan", exact: true }));
  await keyboard(page.getByRole("button", { name: "Legg til oppgave" }));
  const sheet = page.getByRole("region", { name: "Valgt element" });
  const title = "Møteplass" + "X".repeat(100), note = "Observasjon" + "Y".repeat(110);
  await sheet.getByRole("textbox", { name: "Tittel" }).fill(title);
  await sheet.getByRole("textbox", { name: "Notat" }).fill(note);
  await sheet.getByRole("radiogroup", { name: "Oppgavestatus" }).getByText("Gjort", { exact: true }).click();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await fits(".sheet-body");
  await keyboard(sheet.getByRole("button", { name: "Lagre", exact: true }));
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0]?.note)).toBe(note);
  const plan = page.getByRole("region", { name: "Plan" });
  await expect(plan.locator("[data-item-row]").filter({ hasText: title })).toBeVisible();
  // Save moves focus to the saved row two frames later (J-1); wait for it so the next focus is not taken back.
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(":focus")).toContainText(title.slice(0, 20));
  await fits(".perspective-panel");
  await keyboard(page.getByRole("tab", { name: "Liste", exact: true }));
  await expect(page.getByRole("region", { name: "Liste" }).getByRole("button", { name: new RegExp(title) })).toBeVisible();
  await fits(".list");
  await keyboard(page.getByRole("tab", { name: "Oversikt", exact: true }));
  const brief = page.getByRole("region", { name: "Oversikt" });
  await expect(brief.getByRole("button", { name: title })).toBeVisible();
  await brief.locator("summary").focus();
  await brief.locator("summary").press("Enter");
  await expect(brief.getByText(note)).toBeVisible();
  await fits(".perspective-panel");
  await fits(".app");
  await page.screenshot({ path: `e2e-artifacts/brief-320-${info.project.name}.png` });
  await page.getByRole("button", { name: "Innstillinger", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Innstillinger" });
  await settings.getByRole("combobox", {name:"Utseende", exact:true}).selectOption("dark");
  await settings.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({ path: `e2e-artifacts/brief-320-dark-${info.project.name}.png` });
  await keyboard(page.getByRole("button", { name: "Arbeidsområde og filer", exact: true }));
  const menu = page.getByRole("menu", { name: "Arbeidsområde og filer", exact: true });
  await expect(menu.getByRole("menuitem")).toHaveCount(5);
  await expect(menu.getByRole("menuitem",{name:"Offisielle kilder"})).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Eksporter elementer", exact: true })).toBeVisible();
  await fits(".react-aria-Menu");
  await page.screenshot({ path: `e2e-artifacts/more-320-dark-${info.project.name}.png` });
  await menu.getByRole("menuitem", { name: "Eksporter elementer", exact: true }).click();
  const transfer = page.getByRole("dialog", { name: "Eksporter elementer", exact: true });
  await expect(transfer.getByRole("button",{name:"GeoJSON",exact:true})).toBeVisible();
  await expect(transfer.getByRole("button",{name:"KML / GPX",exact:true})).toBeVisible();
  await fits(".transfer-choice");
  await transfer.getByRole("button",{name:"Lukk",exact:true}).click();
  await expect(transfer).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Arbeidsområde og filer",exact:true})).toBeFocused();
  await page.setViewportSize({ width: 640, height: 320 });
  await fits(".perspective-panel");
  await fits(".app");
  await page.screenshot({ path: `e2e-artifacts/brief-landscape-${info.project.name}.png` });
});

test("Save reports the committed result inline, refuses false success and permits retry", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  await list.getByRole("button", { name: "Gå til plan" }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Bekreftet lagring");
  await page.evaluate(() => {
    const db = (window as any).__gcWorkspace.db;
    (window as any).__gcOriginalTransaction = db.transaction;
    db.transaction = () => Promise.reject(new Error("synthetic save failure"));
  });
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Behold teksten");
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  // D-02: failure is inline and announced, never a blocking dialog, and nothing is claimed as saved.
  await expect(sheet.locator("[data-form-status]")).toContainText("Ikke lagret. Endringene dine er fortsatt her.");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("Behold teksten");
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).length)).toBe(0);
  await page.evaluate(() => { (window as any).__gcWorkspace.db.transaction = (window as any).__gcOriginalTransaction; });
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("«Bekreftet lagring» er lagt til.");
  await expect.poll(() => page.evaluate(async () => {
    const [item] = await (window as any).__gcWorkspace.db.items.toArray();
    return [item.title, item.note];
  })).toEqual(["Bekreftet lagring", "Behold teksten"]);
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  await list.getByRole("button", { name: /Bekreftet lagring/ }).click();
  await expect(list).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "Notat" })).toHaveValue("Behold teksten");
});

test("a status chosen in the editor is committed only by Save, with the other fields", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt element" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Status i skjema");
  await sheet.getByRole("radiogroup", { name: "Oppgavestatus" }).getByText("Gjort", { exact: true }).click();
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).length)).toBe(0);
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.outbox.toArray()).map((o: any) => [o.op.type, o.op.fields?.workStatus]))).toEqual([["create", "done"]]);
});


test.describe("map readiness and empty-list navigation", () => {
  test.use({ serviceWorkers: "block" });
  test("Plan action stays in place as the basemap becomes ready", async ({ page }) => {
    let release!: () => void;
    const hold = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/basemap/lillestrom.pmtiles", async route => {
      await hold;
      await route.continue();
    });
    try {
      await page.goto("/");
      await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
      await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
      const list = page.getByRole("region", { name: "Liste" });
      const map = list.getByRole("button", { name: "Gå til kartet", exact: true });
      const plan = list.getByRole("button", { name: "Gå til plan", exact: true });
      await expect(map).toBeDisabled();
      await expect(plan).toBeEnabled();
      const before = await plan.boundingBox();
      expect(before).not.toBeNull();
      release();
      await page.waitForFunction(() => (window as any).__gc?.ready === true);
      await expect(map).toBeEnabled();
      const after = await plan.boundingBox();
      expect(after).not.toBeNull();
      expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1);
      await plan.click();
      await expect(page.getByRole("region", { name: "Plan" })).toBeVisible();
    } finally {
      release();
    }
  });
});
