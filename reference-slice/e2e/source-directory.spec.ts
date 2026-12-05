import { test, expect } from "@playwright/test";

// The external-request check must see every request; in WebKit page.route misses those a service worker handles.
test.describe(() => {
  test.use({ serviceWorkers: "block" });
  test("manual directory switches municipality without transmitting workspace data", async ({ page }) => {
    const external: string[] = [];
    const origin = new URL("/", test.info().project.use.baseURL as string).origin;
    await page.route("**/*", async route => {
      if (new URL(route.request().url()).origin !== origin) {
        external.push(route.request().url());
        await route.abort();
      } else await route.continue();
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Innstillinger", exact: true }).click();
    await page.getByText("Om Green Core", { exact: true }).click();
    await page.getByRole("button", { name: "Offisielle kilder", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Offisielle kilder" });
    await expect(dialog.getByRole("tooltip")).toHaveCount(0);
    await dialog.getByRole("button",{name:"Om Offisielle kilder",exact:true}).click();
    await expect(dialog.getByRole("tooltip")).toContainText("Åpne lenkene");
    await page.keyboard.press("Escape");
    await dialog.getByText("Kommunal informasjon", { exact: true }).click();
    const select = dialog.getByRole("combobox", { name: "Velg kommune" });
    await expect(select).toHaveValue("");
    await expect(dialog.getByRole("link", { name: "Vann og avløp", exact: true })).toHaveCount(0);
    await select.fill("Lillestrom");
    // C-08: arrows and Enter choose a suggestion.
    await select.press("ArrowDown");
    await expect(dialog.getByRole("listbox",{name:"Forslag til kommuner"}).getByRole("option",{name:"Lillestrøm",exact:true})).toHaveAttribute("aria-selected","true");
    await select.press("Enter");
    await expect(dialog.getByRole("link", { name: "Vann og avløp" })).toHaveAttribute("href", "https://www.lillestrom.kommune.no/vann-og-avlop/");
    await select.fill("Berg");
    await dialog.getByRole("listbox",{name:"Forslag til kommuner"}).getByRole("option",{name:"Bergen",exact:true}).click();
    expect(await page.evaluate(() => localStorage.getItem("gc-municipality-v1"))).toBe("bergen");
    await expect(dialog.getByRole("link", { name: "Vann og avløp" })).toHaveAttribute("href", "https://www.bergen.kommune.no/hvaskjer/tema/meldinger-fra-vaktsentralen");
    await expect(dialog.getByRole("link", { name: "Bergen", exact: true })).toHaveAttribute("rel", "noopener noreferrer");
    await select.fill("zzzzzzz");
    await expect(dialog.getByRole("listbox",{name:"Forslag til kommuner"}).getByRole("option")).toHaveCount(0);
    await expect(dialog.getByRole("link", { name: "Vann og avløp", exact: true })).toHaveCount(0);
    await dialog.getByText("Strøm og mobilnett", { exact: true }).click();
    await expect(dialog.getByRole("link", { name: "Driftsmeldinger – ice" })).toHaveAttribute("href", "https://www.ice.no/driftsmeldinger/");
    expect(external).toEqual([]);
    await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    const settings=page.getByRole("dialog",{name:"Innstillinger"});
    await expect(settings).toBeVisible();
    await expect(settings.getByRole("button",{name:"Offisielle kilder"})).toBeVisible();
    await settings.getByRole("button",{name:"Lukk",exact:true}).click();
  });
});

test("source note requires explicit save, survives failure and is usable offline", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await page.getByRole("button", { name: "Innstillinger", exact: true }).click();
  await page.getByText("Om Green Core", { exact: true }).click();
  await page.getByRole("button", { name: "Offisielle kilder", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Offisielle kilder" });
  await dialog.getByText("Lagre et notat fra en kilde", { exact: true }).click();
  await dialog.getByLabel("Velg kilde").selectOption("met");
  await dialog.getByLabel("Tittel", { exact: true }).fill("Øvelse – kildenotat");
  await dialog.getByLabel("Hva melder kilden?").fill("Fiktiv melding for øvelse.");
  const rows = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()));
  expect(await rows()).toHaveLength(0);
  await context.setOffline(true);
  await page.evaluate(() => { const db = (window as any).__gcWorkspace.db; (window as any).__gcSourceBulk = db.outbox.bulkAdd; db.outbox.bulkAdd = () => Promise.reject(new Error("fixture")); });
  await dialog.getByRole("button", { name: "Lagre privat notat" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Notatet ble ikke lagret");
  expect(await rows()).toHaveLength(0);
  await expect(dialog.getByLabel("Hva melder kilden?")).toHaveValue("Fiktiv melding for øvelse.");
  await page.evaluate(() => { const db = (window as any).__gcWorkspace.db; db.outbox.bulkAdd = (window as any).__gcSourceBulk; });
  await dialog.getByRole("button", { name: "Lagre privat notat" }).click();
  await expect(dialog.getByRole("status")).toContainText("Notatet er lagret");
  // WP-F3: the form stays open with the same source, cleared, and Title focused for the next note.
  await expect(dialog.getByLabel("Tittel", { exact: true })).toBeFocused();
  await expect(dialog.getByLabel("Tittel", { exact: true })).toHaveValue("");
  await expect(dialog.getByLabel("Velg kilde")).toHaveValue("met");
  const saved = await rows();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ title: "Øvelse – kildenotat", kind: "note", geometry: null,
    sourceType: "reported_by_other", verification: "unverified", observedAt: null, validUntil: null });
  expect(saved[0].note).toContain("https://www.met.no/vaer-og-klima/ekstremvaervarsler-og-andre-farevarsler");
  expect(saved[0].note).toContain("Fiktiv melding for øvelse.");
  await expect(dialog).toBeVisible();
  // WP-F3: the count of notes from this source, with a way to see them.
  await expect(dialog.getByText("1 notat er lagret fra denne kilden.")).toBeVisible();
  await dialog.getByRole("button", { name: "Vis i listen" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("dialog",{name:"Innstillinger"})).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Øvelse – kildenotat/ })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  expect(await rows()).toEqual(saved);
});

test("source backdrop and Escape leave the settings stack; explicit Close returns to Settings",async({page,hasTouch})=>{await page.goto("/");const gear=page.getByRole("button",{name:"Innstillinger",exact:true});const settings=page.getByRole("dialog",{name:"Innstillinger"});const dialog=page.getByRole("dialog",{name:"Offisielle kilder"});const open=async()=>{await gear.click();const button=settings.getByRole("button",{name:"Offisielle kilder",exact:true});if(!await button.isVisible())await settings.getByText("Om Green Core",{exact:true}).click();await button.click();await expect(dialog).toBeVisible();};await open();if(hasTouch)await page.touchscreen.tap(2,2);else await page.mouse.click(2,2);await expect(dialog).not.toBeVisible();await expect(settings).not.toBeVisible();await open();await page.keyboard.press("Escape");await expect(dialog).not.toBeVisible();await expect(settings).not.toBeVisible();await open();await dialog.getByRole("button",{name:"Lukk",exact:true}).click();await expect(settings).toBeVisible();});
