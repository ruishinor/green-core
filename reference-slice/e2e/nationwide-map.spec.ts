import { closeCardIfOpen } from "./editor-save";
import { test, expect } from "@playwright/test";
// Synthetic non-geographic 256 x 256 PNG; intercept every provider request.
// No live traffic or private coordinates leave the browser.
const tile = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAACAUlEQVR42u3TMQ0AAAgEsfdvASWMOGNGA02q4JJL9cBbkQADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAABhABQwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgAA6iAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGACuBdwpHzwYrdzFAAAAAElFTkSuQmCC","base64");
// Provider routing only; real worker/cache lifecycle remains covered elsewhere.
test.use({ serviceWorkers: "block" });
test("explicit nationwide map switch preserves local objects and returns offline", async ({ page, context }) => {
  const requests: string[] = [];
  await context.route("https://cache.kartverket.no/**", async route => {
    requests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "image/png", body: tile, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{ timeout: 30000 });
  expect(requests).toHaveLength(0);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const editor = page.getByRole("region",{name:"Valgt objekt"});
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Privat testoppgave");
  const rows = () => page.evaluate(async () => (window as any).__gc.db.items.toArray());
  await editor.getByRole("button",{name:"Lagre", exact: true}).click();
  await expect.poll(async () => (await rows())[0]?.title).toBe("Privat testoppgave");
  await closeCardIfOpen(page);
  await page.getByRole("tab",{name:"Kart",exact:true}).click();
  await page.evaluate(() => (window as any).__gc.core.map.jumpTo({center:[5.3221,60.393],zoom:13}));
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  const open = page.locator(".map-switch").getByRole("button",{name:/^Kart/});
  // WP-E3: one Map button; its name starts with its visible text (2.5.3). The pill opens the sheet at Online, never switching by itself.
  expect((await open.getAttribute("aria-label"))).toBeNull();
  await page.locator(".map-coverage-pill").getByRole("button",{name:"Bruk nettkart"}).click();
  const sheet = page.getByRole("dialog",{name:"Kart",exact:true});
  await expect(sheet.getByRole("heading",{name:"På nett"})).toBeFocused();
  await expect(sheet.getByRole("heading",{name:"Bakgrunnskart"})).toBeVisible();
  await expect(sheet.getByRole("heading",{name:"Vis i kartet"})).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.screenshot({ path: "e2e-artifacts/map-sheet-online-focus.png" });
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.click();
  await expect(page.getByText("Nettkart sender IP-adressen din og kartutsnittet til Kartverket.",{exact:true})).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.getByRole("button",{name:"Norgeskart (på nett)",exact:true}).click();
  await expect(page.getByRole("link",{name:"© Kartverket",exact:true})).toBeVisible();
  await expect(open).toContainText("Norgeskart (på nett)");
  await expect.poll(() => requests.filter(x=>x.includes("/topo/")).length,{timeout:15000,message:"Selected online source must request topographic tiles"}).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => {
    const m=(window as any).__gc.core.map;
    return m.getLayer("gc-kartverket-basemap") && m.getSource("gc-items") && m.isSourceLoaded("gc-kartverket");
  })).toBe(true);
  expect(await page.evaluate(() => (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,3);
  // The provider request contains only the fixed tile template and integer tile coordinates.
  expect(requests.every(u=>/^https:\/\/cache\.kartverket\.no\/v1\/wmts\/1\.0\.0\/(topo|topograatone)\/default\/webmercator\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
  const dialog=page.getByRole("dialog",{name:"Kart",exact:true});
  if (!(await dialog.isVisible())) await open.click();
  await dialog.getByRole("button",{name:"Gråtonekart (på nett)",exact:true}).click();
  await expect(open).toContainText("Gråtonekart (på nett)");
  await expect.poll(() => requests.filter(x=>x.includes("/topograatone/")).length,{timeout:15000,message:"Selected greyscale source must request tiles"}).toBeGreaterThan(0);
  if (await dialog.isVisible()) await page.keyboard.press("Escape");
  await context.setOffline(true);
  await expect(open).toContainText("Detaljkart Lillestrøm (uten nett)");
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"© OpenStreetMap",exact:true})).toBeVisible();
  await expect.poll(() => page.evaluate(() => !(window as any).__gc.core.map.getSource("gc-kartverket"))).toBe(true);
  expect((await rows())[0]?.title).toBe("Privat testoppgave");
  await context.setOffline(false);
  await page.getByRole("tab",{name:"Plan",exact:true}).click();
  await expect(page.getByRole("region",{name:"Plan"}).getByText("Privat testoppgave")).toBeVisible();
});
