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
  await page.getByRole("button", { name: "Mer", exact: true }).click();
  await page.getByRole("menuitem", { name: "Offisielle kilder" }).click();
  const dialog = page.getByRole("dialog", { name: "Offisielle kilder" });
  await expect(dialog.getByText("Varsler er ikke hentet inn her. Åpne kildene for oppdatert informasjon.")).toBeVisible();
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
