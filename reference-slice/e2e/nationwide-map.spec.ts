import { closeCardIfOpen } from "./editor-save";
import { test, expect } from "@playwright/test";
// Synthetic non-geographic 256 x 256 PNG; intercept every provider request.
// No live traffic or private coordinates leave the browser.
const tile = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAACwElEQVR4nO3TIQEAIADAMKAB/R2RSEQMxLcEN5/7ngFV63cA/GQA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQZgDQDkGYA0gxAmgFIMwBpBiDNAKQ99BEDhWvW0rsAAAAASUVORK5CYII=", "base64");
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
  const editor = page.getByRole("region",{name:"Valgt element"});
  await editor.getByRole("textbox",{name:"Tittel"}).fill("Privat testoppgave");
  const rows = () => page.evaluate(async () => (window as any).__gc.db.items.toArray());
  await editor.getByRole("button",{name:"Lagre", exact: true}).click();
  await expect.poll(async () => (await rows())[0]?.title).toBe("Privat testoppgave");
  await closeCardIfOpen(page);
  await page.getByRole("tab",{name:"Kart",exact:true}).click();
  await page.evaluate(() => (window as any).__gc.core.map.jumpTo({center:[5.3221,60.393],zoom:13}));
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  const open = page.getByRole("button",{name:"Kartlag",exact:true});
  expect(requests).toHaveLength(0);
  await open.click();
  const sheet = page.getByRole("dialog",{name:"Kartlag",exact:true});
  await expect(sheet.getByRole("heading",{name:"Kartlag",exact:true})).toBeFocused();
  await expect(sheet.getByRole("heading",{name:"Karttype"})).toBeVisible();
  await expect(sheet.getByRole("heading",{name:"Vis i kartet"})).toBeVisible();
  await expect(sheet.getByText("Nettkart sender IP-adressen din og kartutsnittet til Kartverket.",{exact:true})).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await page.screenshot({ path: "e2e-artifacts/map-sheet-online-focus.png" });
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  // The coverage pill switches to the online map only when pressed.
  await page.locator(".map-coverage-pill").getByRole("button",{name:"Bruk nettkart"}).click();
  await expect(page.getByRole("link",{name:"© Kartverket",exact:true})).toBeVisible();
  await expect(open).toHaveAttribute("data-map-mode","topo");
  await expect.poll(() => requests.filter(x=>x.includes("/topo/")).length,{timeout:15000,message:"Selected online source must request topographic tiles"}).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => {
    const m=(window as any).__gc.core.map;
    return m.getLayer("gc-kartverket-basemap") && m.getSource("gc-items") && m.isSourceLoaded("gc-kartverket");
  })).toBe(true);
  expect(await page.evaluate(() => (window as any).__gc.core.map.getCenter().lng)).toBeCloseTo(5.3221,3);
  await expect(page.locator(".map-coverage-warning")).toHaveCount(0);
  // The provider request contains only the fixed tile template and integer tile coordinates.
  expect(requests.every(u=>/^https:\/\/cache\.kartverket\.no\/v1\/wmts\/1\.0\.0\/(topo|topograatone)\/default\/webmercator\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
  await open.click();
  await sheet.getByRole("button",{name:"Gråtone",exact:true}).click();
  await expect(open).toHaveAttribute("data-map-mode","topograatone");
  await expect.poll(() => requests.filter(x=>x.includes("/topograatone/")).length,{timeout:15000,message:"Selected greyscale source must request tiles"}).toBeGreaterThan(0);
  if (await sheet.isVisible()) await page.keyboard.press("Escape");
  await context.setOffline(true);
  await expect(open).toHaveAttribute("data-map-mode","local");
  await expect(page.getByText("Utenfor det lokale kartutsnittet.",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"© OpenStreetMap",exact:true})).toBeVisible();
  await expect.poll(() => page.evaluate(() => !(window as any).__gc.core.map.getSource("gc-kartverket"))).toBe(true);
  expect((await rows())[0]?.title).toBe("Privat testoppgave");
  await context.setOffline(false);
  await page.getByRole("tab",{name:"Plan",exact:true}).click();
  await expect(page.getByRole("region",{name:"Plan"}).getByText("Privat testoppgave")).toBeVisible();
});

test("a missing tile warns even when a parent is available, and retry clears the warning", async ({ page, context }) => {
  let status = 404;
  let parents = 0;
  await context.route("https://cache.kartverket.no/**", async route => {
    const zoom = Number(new URL(route.request().url()).pathname.split("/").at(-3));
    if (zoom < 17 && status === 404) parents++;
    const code = zoom < 17 ? 200 : status;
    await route.fulfill({ status: code, headers: { "Access-Control-Allow-Origin": "*" },
      ...(code === 200 && { contentType: "image/png", body: tile }) });
  });
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready);
  await page.evaluate(() => { (window as any).__gc.core.map.jumpTo({ center: [10.321258, 63.353546], zoom: 16 }); });
  const select = async () => {
    await page.getByRole("button", { name: "Kartlag", exact: true }).click();
    await page.getByRole("dialog", { name: "Kartlag", exact: true }).getByRole("button", { name: "Kart", exact: true }).click();
    await page.waitForFunction(() => {
      const m = (window as any).__gc.core.map;
      return m.getSource("gc-kartverket") && m.isSourceLoaded("gc-kartverket");
    });
  };
  const warning = page.locator(".map-coverage-warning");
  await select();
  await expect(warning).toBeVisible();
  await expect.poll(() => parents).toBeGreaterThan(0);
  status = 204;
  await select();
  await expect(warning).toBeVisible();
  status = 200;
  await select();
  await expect(warning).toHaveCount(0);
});
