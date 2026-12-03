import { test, expect } from "@playwright/test";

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
  const select = dialog.getByLabel("Velg kommune");
  await expect(select).toHaveValue("");
  await expect(dialog.getByRole("link", { name: "Vann og avløp", exact: true })).toHaveCount(0);
  await select.selectOption("lillestrom");
  await expect(dialog.getByRole("link", { name: "Vann og avløp" })).toHaveAttribute("href", "https://www.lillestrom.kommune.no/vann-og-avlop/");
  await select.selectOption("bergen");
  await expect(dialog.getByRole("link", { name: "Vann og avløp" })).toHaveAttribute("href", "https://www.bergen.kommune.no/hvaskjer/tema/meldinger-fra-vaktsentralen");
  await expect(dialog.getByRole("link", { name: "Bergen", exact: true })).toHaveAttribute("rel", "noopener noreferrer");
  await select.selectOption("");
  await expect(dialog.getByRole("link", { name: "Vann og avløp", exact: true })).toHaveCount(0);
  await dialog.getByText("Strøm og mobilnett", { exact: true }).click();
  await expect(dialog.getByRole("link", { name: "Driftsmeldinger – ice" })).toHaveAttribute("href", "https://www.ice.no/driftsmeldinger/");
  expect(external).toEqual([]);
  await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(dialog).not.toBeVisible();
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
  const saved = await rows();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ title: "Øvelse – kildenotat", kind: "note", geometry: null,
    sourceType: "reported_by_other", verification: "unverified", observedAt: null, validUntil: null });
  expect(saved[0].note).toContain("https://www.met.no/vaer-og-klima/ekstremvaervarsler-og-andre-farevarsler");
  expect(saved[0].note).toContain("Fiktiv melding for øvelse.");
  await dialog.getByRole("button", { name: "Lukk", exact: true }).click();
  await page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("button", { name: "Liste", exact: true }).click();
  await expect(page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Øvelse – kildenotat/ })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  expect(await rows()).toEqual(saved);
});
