import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("brief downloads committed text locally", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const nav = page.getByRole("navigation", { name: "Arbeidsflatevisninger" });
  await nav.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const editor = page.getByRole("region", { name: "Valgt objekt" });
  await editor.getByRole("textbox", { name: "Tittel" }).fill("Kontroller møteplass");
  await editor.getByRole("textbox", { name: "Notat" }).fill("Sjekk adkomst.");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0]?.note)).toBe("Sjekk adkomst.");
  await editor.getByRole("button", { name: "Lukk", exact: true }).click();
  await nav.getByRole("button", { name: "Oversikt", exact: true }).click();
  const brief = page.getByRole("region", { name: "Oversikt" });
  await expect(brief.getByText(/Tekstfilen inneholder lagrede notater/)).toBeVisible();
  const download = page.waitForEvent("download");
  await brief.getByRole("button", { name: "Last ned oversikt (tekst)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("green-core-oversikt.txt");
  const path = await file.path();
  expect(path).not.toBeNull();
  const content = await readFile(path!, "utf8");
  expect(content).toContain("Kontroller møteplass");
  expect(content).toContain("Sjekk adkomst.");
  expect(content).toContain("Oppgavestatus: Åpen");
  expect(content).toContain("Observert: Ikke registrert");
});
