import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("brief downloads committed text locally", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  const nav = page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
  await nav.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const editor = page.getByRole("region", { name: "Valgt element" });
  const titleField=editor.getByRole("textbox",{name:"Tittel"});
  expect(await titleField.evaluate(el=>!!(el.compareDocumentPosition(document.querySelector(".sheet-body textarea")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await titleField.fill("Kontroller møteplass");
  await editor.getByRole("textbox", { name: "Notat" }).fill("Sjekk adkomst.");
  await editor.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray())[0]?.note)).toBe("Sjekk adkomst.");
  await nav.getByRole("tab", { name: "Oversikt", exact: true }).click();
  const brief = page.getByRole("region", { name: "Oversikt" });
  const title = brief.getByRole("button", { name: "Kontroller møteplass", exact: true });
  await expect(title).toBeVisible();
  // The explanation (incl. that downloads are unencrypted) is in the heading's (i) tooltip (owner feedback, 4 Dec 2026).
  await brief.getByRole("button", { name: "Om Oversikt", exact: true }).click();
  await expect(page.getByRole("tooltip")).toContainText("ukrypterte filer");
  await brief.getByRole("button", { name: "Om Oversikt", exact: true }).click();
  // Items, Not done; "Started" is listed only when a task is started (GC-UX-316).
  await expect(brief.locator(".overview-counts dd")).toHaveText(["1","1"]);
  // One secondary Download menu with three formats, not three primary buttons (C-17).
  const downloadMenu=brief.getByRole("button",{name:"Last ned",exact:true});
  await expect(downloadMenu).not.toHaveClass(/primary/);
  await downloadMenu.click();
  await expect(page.locator("#brief-file-notice")).toBeInViewport({ratio: 1});
  await expect(page.getByRole("menu", {name:"Last ned"})).toHaveAccessibleDescription(/ukrypterte.*notater og posisjoner/);
  await expect(page.getByRole("menuitem")).toHaveText(["Oversikt som tekst (.txt)","Oversikt som nettside (.html)","Oversikt med kart (.html)"]);
  await page.keyboard.press("Escape");
  expect(await title.evaluate((el) => {
    const warning = document.querySelector(".overview-export");
    return !!warning && !!(el.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  const missing = brief.getByText("Observert: Ikke registrert", { exact: true });
  await expect(missing).not.toBeVisible();
  await brief.getByText("Notat", { exact: true }).click();
  await expect(brief.getByText("Sjekk adkomst.",{exact:true})).toBeVisible();
  await expect(missing).toHaveCount(0);
  await expect(brief.getByText("Gyldig til: Ikke registrert", { exact: true })).toHaveCount(0);
  const download = page.waitForEvent("download");
  await brief.getByRole("button", { name: "Last ned", exact: true }).click();
  await page.getByRole("menuitem", { name: "Oversikt som tekst (.txt)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("green-core-oversikt.txt");
  const path = await file.path();
  expect(path).not.toBeNull();
  const content = await readFile(path!, "utf8");
  expect(content).toContain("Kontroller møteplass");
  expect(content).toContain("Sjekk adkomst.");
  expect(content).toContain("Oppgavestatus: Ikke gjort");
  expect(content).toContain("Observert: Ikke registrert");
});
