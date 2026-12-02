import { test, expect } from "@playwright/test";

test("committed local tasks remain editable when map initialization is unavailable", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = page.getByRole("region", { name: "Valgt objekt" });
  await sheet.getByRole("textbox", { name: "Tittel" }).fill("Oppgave uten kart");
  await expect.poll(() => page.evaluate(async () => (await (window as any).__gc.db.items.toArray())[0]?.title)).toBe("Oppgave uten kart");
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: any[]) {
      if (kind.startsWith("webgl") || kind === "experimental-webgl") return null;
      return Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.reload();
  await expect(page.getByRole("region", { name: "Kart" }).getByRole("alert")).toContainText("Kartet er ikke tilgjengelig");
  await expect(page.getByRole("button", { name: "Legg til", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("region", { name: "Plan" }).getByRole("button", { name: /Oppgave uten kart/ }).click();
  await sheet.getByLabel("Oppgavestatus").selectOption("done");
  await sheet.getByRole("button", { name: "Lukk" }).click();
  await page.getByRole("button", { name: "Oversikt", exact: true }).click();
  await expect(page.getByRole("region", { name: "Oversikt" }).getByText("Ferdig", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  await page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Oppgave uten kart/ }).click();
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("region", { name: "Liste" })).toBeVisible();
});

test("cache storage denial becomes a disclosed basemap failure", async ({ page }) => {
  await page.addInitScript(() => {
    const original = CacheStorage.prototype.open;
    CacheStorage.prototype.open = function (name: string) {
      if (name === "gc-basemaps-v1") return Promise.reject(new DOMException("synthetic denial", "SecurityError"));
      return original.call(this, name);
    };
  });
  await page.goto("/");
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap", "failed");
  await page.getByRole("button", { name: "Lagringsstatus" }).click();
  await expect(page.getByText("Frakoblet kart ble ikke lastet ned", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Prøv igjen" })).toBeEnabled();
});
