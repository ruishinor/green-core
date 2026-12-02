import { test, expect } from "@playwright/test";
// Provider fixtures must run in a fresh context without an active service worker.
// The real offline worker lifecycle is tested in the independent benchmark/worker suites.
test.use({ serviceWorkers: "block" });
// Synthetic non-geographic 256 x 256 PNG; intercept every provider request.
// No live traffic or private coordinates leave the browser.
const tile = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAACAUlEQVR42u3TMQ0AAAgEsfdvASWMOGNGA02q4JJL9cBbkQADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAABhABQwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgAA6iAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGACuBdwpHzwYrdzFAAAAAElFTkSuQmCC","base64");
test("explicit nationwide map switch preserves local objects and returns offline", async ({ page, context }) => {
  const requests: string[] = [];
  let failTiles = true;
  await context.route("https://cache.kartverket.no/**", async route => {
    requests.push(route.request().url());
    await route.fulfill(failTiles ? { status: 503, headers: { "Access-Control-Allow-Origin": "*" }, body: "Unavailable" } : { status: 200, contentType: "image/png", body: tile, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.goto("/");
  expect(await page.evaluate(async () => !("serviceWorker" in navigator) ||
    (!navigator.serviceWorker.controller && (await navigator.serviceWorker.getRegistrations()).length === 0))).toBe(true);
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  await expect(page.locator("[data-basemap]")).toHaveAttribute("data-basemap","ready",{ timeout: 30000 });
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  const editor = page.getByRole("region",{name:"Valgt objekt"});
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Privat testoppgave");
  const rows = () => page.evaluate(async () => (window as any).__gc.db.items.toArray());
  await expect.poll(async () => (await rows())[0]?.title).toBe("Privat testoppgave");
  await editor.getByRole("button",{name:"Lukk",exact:true}).click();
  await page.getByRole("button",{name:"Kart",exact:true}).click();
  await page.evaluate(() => (window as any).__gc.core.map.jumpTo({center:[5.3221,60.393],zoom:13}));
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  const open = page.getByRole("button",{name:"Velg kartgrunnlag"});
  await open.click();
  await expect(page.getByText(/Kartverket mottar IP-adressen/)).toBeVisible();
  await page.getByRole("button",{name:"Norgeskart (nett)",exact:true}).click();
  await expect(page.getByRole("link",{name:"© Kartverket",exact:true})).toBeVisible();
  await expect(open).toContainText("Norgeskart (nett)");
  await expect.poll(() => requests.filter(x=>x.includes("/topo/")).length,{timeout:15000,message:"Selected online source must request topographic tiles"}).toBeGreaterThan(0);
  await expect(page.getByRole("alert").filter({hasText:"Noen kartfliser kunne ikke lastes"})).toBeVisible({timeout:15000});
  failTiles = false;
  const beforeRetry = requests.length;
  await open.click();
  await page.getByRole("dialog",{name:"Velg kartgrunnlag"}).getByRole("button",{name:"Norgeskart (nett)",exact:true}).click();
  await expect.poll(() => requests.length,{timeout:15000,message:"Retry of selected source must issue a fresh request"}).toBeGreaterThan(beforeRetry);
  await expect.poll(() => page.evaluate(() => {
    const m=(window as any).__gc.core.map;
    return m.getLayer("gc-kartverket-basemap") && m.getSource("gc-items") && m.isSourceLoaded("gc-kartverket");
  })).toBe(true);
  expect(await page.evaluate(() => (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,3);
  // The provider request contains only the fixed tile template and integer tile coordinates.
  expect(requests.every(u=>/^https:\/\/cache\.kartverket\.no\/v1\/wmts\/1\.0\.0\/(topo|topograatone)\/default\/webmercator\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
  const dialog=page.getByRole("dialog",{name:"Velg kartgrunnlag"});
  if (!(await dialog.isVisible())) await open.click();
  await dialog.getByRole("button",{name:"Gråtonekart (nett)",exact:true}).click();
  await expect(open).toContainText("Gråtonekart (nett)");
  await expect.poll(() => requests.filter(x=>x.includes("/topograatone/")).length,{timeout:15000,message:"Selected greyscale source must request tiles"}).toBeGreaterThan(0);
  if (await dialog.isVisible()) await page.keyboard.press("Escape");
  await context.setOffline(true);
  await expect(open).toContainText("Lokalt kart");
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"© OpenStreetMap",exact:true})).toBeVisible();
  await expect.poll(() => page.evaluate(() => !(window as any).__gc.core.map.getSource("gc-kartverket"))).toBe(true);
  expect((await rows())[0]?.title).toBe("Privat testoppgave");
  await context.setOffline(false);
  await page.getByRole("button",{name:"Plan",exact:true}).click();
  await expect(page.getByRole("region",{name:"Plan"}).getByText("Privat testoppgave")).toBeVisible();
});
