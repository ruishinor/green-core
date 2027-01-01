import { test, expect, type Page } from "@playwright/test";
// Route planning (owner request, 4 Dec 2026): provider calls are routed; no real network.
test.use({ serviceWorkers: "block" });

const headers = { "Access-Control-Allow-Origin": "*" };
function encode(points: [number, number][]) {
  let out = "", plat = 0, plon = 0;
  const one = (v: number) => { let n = v < 0 ? ~(v << 1) : v << 1; let s = ""; while (n >= 0x20) { s += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>= 5; } return s + String.fromCharCode(n + 63); };
  for (const [lon, lat] of points) { const la = Math.round(lat * 1e5), lo = Math.round(lon * 1e5); out += one(la - plat) + one(lo - plon); plat = la; plon = lo; }
  return out;
}
const step = (type: string, name: string, distance: number, modifier?: string, exit?: number) => ({ name, distance, maneuver: { type, modifier, exit } });
function osrm(coords: [number, number][]) {
  const legs = coords.slice(1).map((_, i) => ({ distance: 4000 + i * 1000, duration: 600 + i * 120, summary: i ? "Strømsveien" : "Fetveien, Strømsveien",
    steps: [step("depart", "Voldgata", 13), step("roundabout", "Fetveien", 900, "right", 2), step("turn", "Strømsveien", 3000, "left"), step("arrive", "", 0)] }));
  const route = (scale: number) => ({ distance: legs.reduce((a, l) => a + l.distance, 0) * scale, duration: legs.reduce((a, l) => a + l.duration, 0) * scale,
    geometry: { type: "LineString", coordinates: coords }, legs });
  return { code: "Ok", routes: coords.length === 2 ? [route(1), route(1.2)] : [route(1)] };
}

async function setup(page: Page) {
  const calls: { url: URL; body?: unknown }[] = [];
  await page.context().route("https://cache.kartverket.no/**", r => r.abort());
  await page.context().route("https://api.kartverket.no/stedsnavn/v1/**", r => r.fulfill({ status: 200, headers, json: { navn: [
    { skrivemåte: "Lillestrøm stasjon", kommuner: [{ kommunenavn: "Lillestrøm" }], representasjonspunkt: { koordsys: 4326, øst: 11.0467, nord: 59.9527 } }] } }));
  await page.context().route("https://ws.geonorge.no/adresser/v1/**", r => r.fulfill({ status: 200, headers, json: { adresser: [] } }));
  await page.context().route("https://routing.openstreetmap.de/**", r => {
    const url = new URL(r.request().url()); calls.push({ url });
    const coords = decodeURIComponent(url.pathname.split("/").pop()!).split(";").map(p => p.split(",").map(Number) as [number, number]);
    return r.fulfill({ status: 200, headers, json: osrm(coords) });
  });
  await page.context().route("https://api.entur.io/**", r => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: { ...headers, "Access-Control-Allow-Headers": "content-type, et-client-name" } });
    calls.push({ url: new URL(r.request().url()), body: r.request().postDataJSON() });
    const walk = encode([[11.049, 59.955], [11.047, 59.953]]), train = encode([[11.047, 59.953], [10.9, 59.93], [10.75, 59.911]]);
    return r.fulfill({ status: 200, headers, json: { data: { trip: { tripPatterns: [{
      expectedStartTime: "2026-12-07T08:00:00+01:00", expectedEndTime: "2026-12-07T08:21:00+01:00", duration: 1260, walkDistance: 380, distance: 18000,
      legs: [
        { mode: "foot", distance: 380, duration: 300, expectedStartTime: "2026-12-07T08:00:00+01:00", expectedEndTime: "2026-12-07T08:05:00+01:00", fromPlace: { name: "Start" }, toPlace: { name: "Lillestrøm stasjon" }, line: null, pointsOnLink: { points: walk } },
        { mode: "rail", distance: 17620, duration: 960, expectedStartTime: "2026-12-07T08:05:00+01:00", expectedEndTime: "2026-12-07T08:21:00+01:00", fromPlace: { name: "Lillestrøm stasjon" }, toPlace: { name: "Oslo S" }, line: { publicCode: "L1", name: "Lillestrøm–Spikkestad" }, pointsOnLink: { points: train } },
      ] }] } } } });
  });
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__gc?.ready === true);
  return calls;
}
const routeFeatures = (page: Page) => page.evaluate(() => (window as any).__gc.core.map.getSource("gc-route").serialize().data.features.length as number);

test("search bar, directions with several stops, transit and clearing the route", async ({ page }) => {
  const calls = await setup(page);
  const search = page.getByRole("search").getByRole("combobox", { name: "Søk sted eller adresse" });
  await search.fill("Lillestrøm");
  await page.getByRole("option", { name: /Lillestrøm stasjon/ }).click();
  await expect(search).toHaveValue("Lillestrøm stasjon, Lillestrøm");
  await page.screenshot({ path: "e2e-artifacts/route-search.png" });

  await page.getByRole("button", { name: "Veibeskrivelse", exact: true }).click();
  const panel = page.getByRole("region", { name: "Veibeskrivelse" });
  await expect(panel.getByRole("combobox", { name: "Mål B" })).toHaveValue("Lillestrøm stasjon, Lillestrøm");
  const start = panel.getByRole("combobox", { name: "Startpunkt" });
  await expect(start).toBeFocused();
  await expect(panel.getByRole("option", { name: /Din posisjon/ })).toBeVisible();
  await start.fill("59.9300, 10.9000");
  await start.press("Enter");
  await expect(panel.getByRole("button", { name: /via Fetveien og Strømsveien Raskeste rute/ })).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByText("10 min").first()).toBeVisible();
  await expect(panel.getByText("4,0 km").first()).toBeVisible();
  expect(calls.at(-1)!.url.pathname).toBe("/routed-car/route/v1/driving/10.900000,59.930000;11.046700,59.952700");
  expect(calls.at(-1)!.url.searchParams.get("alternatives")).toBe("3");
  await expect.poll(() => routeFeatures(page)).toBe(2);
  await panel.getByText("Detaljer").click();
  await expect(panel.getByText("Ta 2. avkjøring i rundkjøringen inn på Fetveien")).toBeVisible();
  await page.screenshot({ path: "e2e-artifacts/route-car.png" });

  await panel.getByRole("button", { name: "+ Legg til stopp" }).click();
  const c = panel.getByRole("combobox", { name: "Mål C" });
  await c.fill("59.9110 10.7500");
  await c.press("Enter");
  await expect.poll(() => calls.at(-1)!.url.pathname.split(";").length).toBe(3);
  expect(calls.at(-1)!.url.searchParams.get("alternatives")).toBe("false");
  await expect(panel.getByRole("radio", { name: "Kollektivt" })).toBeDisabled();
  await expect(panel.getByRole("heading", { name: /^A → B/ })).toHaveCount(0);
  await panel.getByText("Detaljer").click();
  await expect(panel.getByRole("heading", { name: /^B → C/ })).toBeVisible();
  await panel.getByRole("radio", { name: "Sykkel" }).click();
  await expect.poll(() => calls.at(-1)!.url.pathname.startsWith("/routed-bike/")).toBe(true);
  await page.screenshot({ path: "e2e-artifacts/route-stops.png" });

  await panel.getByRole("button", { name: "Fjern C" }).click();
  await panel.getByRole("radio", { name: "Kollektivt" }).click();
  await expect(panel.getByRole("button", { name: /08:00–08:21/ })).toBeVisible();
  await expect(panel.getByText("Tog L1", { exact: true })).toBeVisible();
  const body = calls.at(-1)!.body as { variables: { from: { coordinates: { latitude: number } }; arriveBy: boolean } };
  expect(body.variables.from.coordinates.latitude).toBe(59.93);
  expect(body.variables.arriveBy).toBe(false);
  await expect.poll(() => routeFeatures(page)).toBe(2);
  await page.screenshot({ path: "e2e-artifacts/route-transit.png" });

  await panel.getByRole("button", { name: "Lukk", exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => routeFeatures(page)).toBe(0);
  await expect(page.getByRole("search")).toBeVisible();
});

test("layers sit at the bottom left with map type, download and what to show", async ({ page }) => {
  await setup(page);
  const layers = page.getByRole("button", { name: "Kartlag", exact: true });
  const box = await layers.boundingBox(), size = page.viewportSize()!;
  expect(box!.x).toBeLessThan(40);
  expect(box!.y + box!.height).toBeGreaterThan(size.height - 140);
  await layers.click();
  const dialog = page.getByRole("dialog", { name: "Kartlag", exact: true });
  await expect(dialog.getByRole("button", { name: "Kart", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Gråtone", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Uten nett", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button",{name:"Vis i kartet",exact:true}).click();
  await expect(dialog.getByRole("checkbox", { name: "Oppgave", exact: true })).toBeVisible();
  await expect(dialog.getByText("Nettkart sender IP-adressen din og kartutsnittet til Kartverket.")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Vis alle markeringer" })).toHaveCount(0);
  await page.screenshot({ path: "e2e-artifacts/layers-panel.png" });
});

test("editing a chosen route stop clears it before reconnect and until the replacement is chosen", async ({page,context}) => {
  const calls = await setup(page);
  await context.setOffline(true);
  await page.getByRole("button",{name:"Veibeskrivelse"}).click();
  const start = page.getByRole("combobox",{name:"Startpunkt"});
  const end = page.getByRole("combobox",{name:"Mål B"});
  await start.fill("59.93, 10.9");
  await start.press("Enter");
  await end.fill("59.95, 11.05");
  await end.press("Enter");
  await expect(end).toHaveValue("59.95000, 11.05000");
  await end.fill("?");
  await context.setOffline(false);
  await expect(page.locator("header")).not.toContainText("Frakoblet");
  // Wait through both the routing and suggestion debounce windows.
  await page.waitForTimeout(600);
  await expect(end).toHaveValue("?");
  expect(calls).toHaveLength(0);
  await end.fill("60.1, 11.2");
  await end.press("Enter");
  await expect.poll(() => calls.map(c=>c.url.pathname)).toEqual([
    "/routed-car/route/v1/driving/10.900000,59.930000;11.200000,60.100000"
  ]);
  await expect.poll(() => routeFeatures(page)).toBe(2);
  await end.fill("");
  await expect.poll(() => routeFeatures(page)).toBe(0);
  await expect(page.locator(".route-option")).toHaveCount(0);

  // A device position may return after the user has started a different destination.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {value: {
      getCurrentPosition: (done: PositionCallback) => {
        (window as any).finishPosition = () => done({coords:{latitude:60.1,longitude:11.2}} as GeolocationPosition);
      },
    }});
  });
  await page.getByRole("option",{name:/Din posisjon/}).click();
  await end.fill("?");
  await page.evaluate(() => (window as any).finishPosition());
  await page.waitForTimeout(450);
  await expect(end).toHaveValue("?");
  expect(calls).toHaveLength(1);
});

test("pasted point coordinates stay local and preserve the map position in both brief orders", async ({page}) => {
  const queries: string[] = [];
  page.on("request", request => {
    const query = new URL(request.url()).searchParams.get("sok");
    if (query) queries.push(query);
  });
  await setup(page);
  const search = page.getByRole("search").getByRole("combobox");
  for (const text of ["59.95, 11.05", "Punkt (lengdegrad, breddegrad; WGS84): 11.05, 59.95",
    "Point (latitude, longitude; WGS84): 59.95, 11.05", "[11.05, 59.95]"]) {
    await search.fill(text);
    await expect(page.getByRole("option",{name:/59\.95000, 11\.05000/})).toContainText("Breddegrad, lengdegrad");
    await page.waitForTimeout(450);
    await search.press("Enter");
    await expect.poll(()=>page.evaluate(()=>(window as any).__gc.core.map.getCenter().toArray())).toEqual([11.05,59.95]);
    expect(queries).toEqual([]);
  }
  await search.fill("[181, 60]");
  await search.press("Enter");
  await expect(search).toHaveAttribute("aria-invalid","true");
  await expect(page.getByRole("search").getByRole("status")).toContainText("Kontroller breddegrad");
  expect(queries).toEqual([]);
});
