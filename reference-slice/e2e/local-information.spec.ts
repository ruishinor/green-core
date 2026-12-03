import { test, expect } from "@playwright/test";
import { openMoreDetails } from "./editor-save";

test("local notes and resources use committed writes and preserve provenance", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const nav = page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
  await nav.getByRole("button", { name: "Liste", exact: true }).click();
  const list = page.getByRole("region", { name: "Liste" });
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  const rows = () => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).filter((i: any) => !i.deleted));
  // Add opens an empty form; nothing is written until Save (D-01).
  await list.getByRole("button", { name: "Legg til notat" }).click();
  await expect(sheet).toBeVisible();
  expect(await rows()).toHaveLength(0);
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Øvelsesnotat");
  await sheet.getByRole("textbox", { name: "Notat" }).fill("Møtested må avklares.");
  await openMoreDetails(page);
  await expect(sheet.getByText("Du velger selv hvor sikker du er på opplysningene. Green Core sjekker dem ikke for deg.")).toHaveCount(0);
  await sheet.getByRole("combobox", { name: "Kilde" }).selectOption("reported_by_other");
  await sheet.getByRole("combobox", { name: "Bekreftelse" }).selectOption("disputed");
  expect(await rows()).toHaveLength(0);
  // A failed Save keeps the form and offers Retry.
  await page.evaluate(() => { const db = (window as any).__gcWorkspace.db, original = db.transaction; db.transaction = function () { db.transaction = original; return Promise.reject(new Error("synthetic write failure")); }; });
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(sheet.locator("[data-form-status]")).toContainText("Ikke lagret.");
  expect(await rows()).toHaveLength(0);
  await sheet.locator("[data-form-status]").getByRole("button", { name: "Prøv igjen" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(async () => (await rows())[0]).toMatchObject({ kind:"note", title:"Øvelsesnotat", note:"Møtested må avklares.", geometry:null, observedAt:null, workStatus:"none", sourceType:"reported_by_other", verification:"disputed" });
  await list.getByRole("button", { name: "Legg til ressurs" }).click();
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Førstehjelpsutstyr");
  await sheet.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(async () => (await rows()).find((i: any) => i.kind === "resource")?.title).toBe("Førstehjelpsutstyr");
  await expect.poll(rows).toHaveLength(2);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await nav.getByRole("button", { name: "Liste", exact: true }).click();
  await list.getByRole("combobox", { name: "Type", exact: true }).selectOption("resource");
  await expect(list.getByRole("button", { name: /Førstehjelpsutstyr/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /Øvelsesnotat/ })).toHaveCount(0);
  await nav.getByRole("button", { name: "Oversikt", exact: true }).click();
  const brief = page.getByRole("region", { name: "Oversikt" });
  await expect(brief.getByText("Notat · Omstridt")).toBeVisible();
  expect((await rows()).find((i: any) => i.kind === "resource")).toMatchObject({ geometry:null, workStatus:"none", observedAt:null });
});
