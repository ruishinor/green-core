import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { chooseFromAddMenu } from "./open-add-menu";
import { closeCardIfOpen, openMoreDetails, reopenRow, saveEditor } from "./editor-save";
import { selectPlacedMarking } from "./select-placed-marking";

// Integrated M1 exercise (product-milestones.md, "Integrated M1 benchmark"), run as one
// person's session in a place outside the Lillestrøm fixture, with the downloaded offline
// Norway map and no network: draw a point, a line and a semi-transparent area, describe and
// correct them, record a note and a resource with source and time, find them, plan a linked
// task, change its status, export a brief, restart offline, recover a deletion and a failed
// save, and restore a backup into an empty browser. Synthetic data only. This is hosted
// emulated-browser evidence; physical Android/iPhone, assistive technology and the week of
// ordinary use remain separate owner-side acceptance.
test.use({ timezoneId: "Europe/Oslo" });

const TROMSO = { lat: "69,6492", lon: "18,9553" };
const active = (page: Page) => page.evaluate(async () => (await (window as any).__gc.db.items.toArray()).filter((i: any) => !i.deleted));
const byTitle = async (page: Page, title: string) => (await active(page)).find((i: any) => i.title === title);
async function tap(page: Page, fx: number, fy: number, touch: boolean) {
  const box = (await page.locator(".maplibregl-canvas").boundingBox())!;
  const x = box.x + box.width * fx, y = box.y + box.height * fy;
  // The drawing bar, search and notices cover part of the map on short phones (iPhone 15 emulation).
  // Tap only where the person would actually reach the map.
  const hit = await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.classList.contains("maplibregl-canvas") ?? false, [x, y]);
  if (!hit) throw new Error(`Map is covered at ${fx},${fy}; choose a visible map position`);
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  // Keep consecutive placements apart from MapLibre's double-tap zoom.
  await page.waitForTimeout(touch ? 550 : 150);
}
async function describe(page: Page, kind: string, title: string, note: string, touch: boolean) {
  await selectPlacedMarking(page, kind, touch);
  const editor = page.getByRole("region", { name: "Valgt element" });
  await editor.getByRole("textbox", { name: "Tittel" }).fill(title);
  await editor.getByRole("textbox", { name: "Notat" }).fill(note);
  await saveEditor(page);
  await expect.poll(async () => (await byTitle(page, title))?.note).toBe(note);
  await closeCardIfOpen(page);
}

test("M1: a personal workspace outside the fixture works offline from capture to brief, restart and restore", async ({ page, context, browser, isMobile }, info) => {
  test.setTimeout(240_000);
  const nav = page.getByRole("navigation", { name: "Visninger i arbeidsområdet" });
  const editor = page.getByRole("region", { name: "Valgt element" });
  const toolbar = page.getByRole("region", { name: "Tegning" });

  // 1. Choose the offline Norway map while online, then work without network.
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 20_000 });
  await page.getByRole("button", { name: "Kartlag", exact: true }).click();
  const layers = page.getByRole("dialog", { name: "Kartlag", exact: true });
  await layers.getByRole("button", { name: "Last ned kart", exact: true }).click();
  await expect(layers.getByRole("button", { name: "Kartet er lastet ned", exact: true })).toBeDisabled({ timeout: 30_000 });
  await page.keyboard.press("Escape");
  await context.setOffline(true);
  try {
    await page.reload();
    await page.waitForFunction(() => (window as any).__gc?.ready === true);
    await expect(page.getByRole("status").first()).toContainText("Frakoblet");

    // 2. Go to Tromsø with the offline alternative to address search.
    const search = page.getByRole("combobox", { name: /Søk/ }).first();
    await search.fill(`${TROMSO.lat} ${TROMSO.lon}`);
    await page.getByRole("option", { name: /69\.64920, 18\.95530/ }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__gc.core.map.getCenter().toArray().map((n: number) => +n.toFixed(3)))).toEqual([18.955, 69.649]);
    await expect.poll(() => page.evaluate(() => (window as any).__gc.core.map.isSourceLoaded("gc-norway-offline"))).toBe(true);
    await search.fill("");
    await page.keyboard.press("Escape");
    // Make Tromsø the place the map opens on (Settings, "Sett som hovedfokus").
    await page.getByRole("button", { name: "Innstillinger" }).click();
    const settings = page.getByRole("dialog", { name: "Innstillinger" });
    const home = settings.locator("section.home-focus");
    await home.getByText("Søk med koordinater", { exact: true }).click();
    await home.getByRole("textbox", { name: "Breddegrad (WGS84)" }).fill(TROMSO.lat);
    await home.getByRole("textbox", { name: "Lengdegrad (WGS84)" }).fill(TROMSO.lon);
    await home.getByRole("button", { name: "Velg posisjon", exact: true }).click();
    await expect(home.getByText("Valgt på kartet (69.6492, 18.9553)")).toBeVisible();
    await settings.getByRole("button", { name: "Lukk", exact: true }).first().click();
    await expect(settings).toHaveCount(0);

    // 3. Point, line and area with ordinary taps or clicks; each commits on Finish/placement.
    await chooseFromAddMenu(page, "Punkt");
    await tap(page, 0.45, 0.45, isMobile);
    await expect.poll(async () => (await active(page)).length).toBe(1);
    await describe(page, "point", "Møtested ved kaia", "Samles her kl. 09.", isMobile);

    await chooseFromAddMenu(page, "Linje");
    await tap(page, 0.25, 0.60, isMobile);
    await tap(page, 0.50, 0.70, isMobile);
    await tap(page, 0.70, 0.62, isMobile);
    await expect(toolbar.getByText(/3 punkter/)).toBeVisible();
    await toolbar.getByRole("button", { name: "Ferdig", exact: true }).click();
    await expect.poll(async () => (await active(page)).length).toBe(2);
    await describe(page, "line", "Gangvei til fjellheisen", "Brøytet, men glatt.", isMobile);

    await chooseFromAddMenu(page, "Område");
    for (const [x, y] of [[0.55, 0.36], [0.80, 0.36], [0.80, 0.52], [0.56, 0.54]]) await tap(page, x!, y!, isMobile);
    await expect(toolbar.getByText(/4 punkter/)).toBeVisible();
    await toolbar.getByRole("button", { name: "Ferdig", exact: true }).click();
    await expect.poll(async () => (await active(page)).length).toBe(3);
    const area = (await active(page)).find((i: any) => i.kind === "area");
    expect(area.geometry.type).toBe("Polygon");
    expect(area.style.fillOpacity).toBeGreaterThan(0);
    expect(area.style.fillOpacity).toBeLessThan(1);
    // Every vertex is in Tromsø, not the fixture.
    for (const [lon, lat] of area.geometry.coordinates[0]) { expect(lon).toBeGreaterThan(18.5); expect(lat).toBeGreaterThan(69.4); }
    await describe(page, "area", "Stengt parkering", "Snørydding hele dagen.", isMobile);

    // 4. Correct the point's position without changing its identity.
    const point = await byTitle(page, "Møtested ved kaia");
    await nav.getByRole("tab", { name: "Liste", exact: true }).click();
    await reopenRow(page, "Møtested ved kaia");
    await editor.getByRole("button", { name: "Endre punktets koordinater" }).click();
    const coords = page.getByRole("dialog", { name: "Endre punktets koordinater" });
    await coords.getByRole("textbox", { name: "Breddegrad (WGS84)" }).fill("69.6500");
    await coords.getByRole("textbox", { name: "Lengdegrad (WGS84)" }).fill("18.9600");
    await coords.getByRole("button", { name: "Lagre", exact: true }).click();
    await expect(coords).toHaveCount(0);
    await expect.poll(async () => (await byTitle(page, "Møtested ved kaia"))?.geometry.coordinates).toEqual([18.96, 69.65]);
    expect((await byTitle(page, "Møtested ved kaia")).id).toBe(point.id);
    await saveEditor(page);

    // 5. A note with source and observation time, and a resource. A failed save keeps the form.
    const list = page.getByRole("region", { name: "Liste" });
    await list.getByRole("button", { name: "Legg til notat" }).click();
    await editor.getByRole("textbox", { name: "Tittel" }).fill("Føreforhold");
    await editor.getByRole("textbox", { name: "Notat" }).fill("Is på fortauet langs Storgata.");
    await openMoreDetails(page);
    await editor.getByRole("combobox", { name: "Kilde" }).selectOption("reported_by_other");
    await editor.getByLabel("Observert", { exact: true }).fill("2026-12-10T08:15");
    await page.evaluate(() => { const db = (window as any).__gcWorkspace.db, original = db.transaction; db.transaction = function () { db.transaction = original; return Promise.reject(new Error("synthetic write failure")); }; });
    await editor.getByRole("button", { name: "Lagre", exact: true }).click();
    await expect(editor.locator("[data-form-status]")).toContainText("Ikke lagret.");
    expect(await byTitle(page, "Føreforhold")).toBeUndefined();
    await editor.locator("[data-form-status]").getByRole("button", { name: "Prøv igjen" }).click();
    await expect(editor).toHaveCount(0);
    await expect.poll(async () => await byTitle(page, "Føreforhold")).toMatchObject({ kind: "note", sourceType: "reported_by_other", observedAt: "2026-12-10T07:15:00.000Z" });
    await list.getByRole("button", { name: "Legg til ressurs" }).click();
    await editor.getByRole("textbox", { name: "Tittel" }).fill("Strøsand i boden");
    await saveEditor(page);
    await expect.poll(async () => (await active(page)).length).toBe(5);

    // 6. Find records in the list.
    const find = list.getByRole("searchbox", { name: "Søk i listen" });
    await find.fill("glatt");
    await expect(list.locator("[data-item-row]")).toHaveCount(1);
    await expect(list.locator("[data-item-row]").first()).toContainText("Gangvei til fjellheisen");
    await find.fill("");

    // 7. Plan a task linked to the area and mark it done.
    await nav.getByRole("tab", { name: "Plan", exact: true }).click();
    await page.getByRole("button", { name: "Legg til oppgave" }).click();
    await editor.getByRole("textbox", { name: "Tittel" }).fill("Varsle naboene");
    await openMoreDetails(page);
    await editor.getByLabel("Tilknyttet kartelement", { exact: true }).selectOption((await byTitle(page, "Stengt parkering")).id);
    await saveEditor(page);
    const plan = page.getByRole("region", { name: "Plan" });
    await expect(plan.getByText("Tilknyttet kartelement: Stengt parkering", { exact: true })).toBeVisible();
    await plan.getByRole("button", { name: "Merk «Varsle naboene» som gjort" }).click();
    await expect.poll(async () => (await byTitle(page, "Varsle naboene"))?.workStatus).toBe("done");

    // 8. A usable brief, exported while offline.
    await nav.getByRole("tab", { name: "Oversikt", exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Last ned", exact: true }).click();
    await page.getByRole("menuitem", { name: /tekst \(\.txt\)/ }).click();
    const brief = readFileSync((await (await download).path())!, "utf8");
    for (const text of ["Varsle naboene", "Stengt parkering", "Føreforhold", "Møtested ved kaia"]) expect(brief).toContain(text);

    // 9. Accidental deletion is undone from the notice.
    await nav.getByRole("tab", { name: "Liste", exact: true }).click();
    await reopenRow(page, "Gangvei til fjellheisen");
    await editor.getByRole("button", { name: "Slett", exact: true }).click();
    await expect.poll(async () => await byTitle(page, "Gangvei til fjellheisen")).toBeUndefined();
    await page.locator(".toast").getByRole("button", { name: "Angre", exact: true }).click();
    await expect.poll(async () => (await byTitle(page, "Gangvei til fjellheisen"))?.kind).toBe("line");

    // 10. Restart offline: work, the offline map and the place are still there.
    const before = (await active(page)).map((i: any) => ({ id: i.id, title: i.title, geometry: i.geometry, workStatus: i.workStatus })).sort((a: any, b: any) => a.id.localeCompare(b.id));
    expect(before).toHaveLength(6);
    await page.reload();
    await page.waitForFunction(() => (window as any).__gc?.ready === true);
    await expect(page.getByRole("button", { name: "Kartlag", exact: true })).toHaveAttribute("data-map-mode", "local");
    await expect.poll(() => page.evaluate(() => (window as any).__gc.core.map.getCenter().toArray().map((n: number) => +n.toFixed(2)))).toEqual([18.96, 69.65]);
    await expect.poll(() => page.evaluate(() => (window as any).__gc.core.map.isSourceLoaded("gc-norway-offline"))).toBe(true);
    expect((await active(page)).map((i: any) => ({ id: i.id, title: i.title, geometry: i.geometry, workStatus: i.workStatus })).sort((a: any, b: any) => a.id.localeCompare(b.id))).toEqual(before);
    await page.screenshot({ path: `e2e-artifacts/m1-integrated-${info.project.name}.png` });

    // 11. Backup, then restore into an empty browser.
    await page.getByRole("button", { name: "Arbeidsområde og filer" }).click();
    await page.getByRole("menuitem", { name: "Sikkerhetskopi av arbeidsområdet" }).click();
    const backup = page.waitForEvent("download");
    await page.getByRole("button", { name: "Last ned sikkerhetskopi" }).click();
    const data = readFileSync((await (await backup).path())!);
    const fresh = await browser.newContext();
    try {
      const other = await fresh.newPage();
      await other.goto(page.url());
      await other.waitForFunction(() => (window as any).__gc?.ready === true);
      await other.getByRole("button", { name: "Arbeidsområde og filer" }).click();
      await other.getByRole("menuitem", { name: "Sikkerhetskopi av arbeidsområdet" }).click();
      await other.locator('input[type="file"]').setInputFiles({ name: "workspace.json", mimeType: "application/json", buffer: data });
      await other.getByRole("button", { name: "Gjenopprett fra valgt fil" }).click();
      await expect(other.getByText("Arbeidsområdet er gjenopprettet.", { exact: true })).toBeVisible();
      expect((await active(other)).map((i: any) => ({ id: i.id, title: i.title, geometry: i.geometry, workStatus: i.workStatus })).sort((a: any, b: any) => a.id.localeCompare(b.id))).toEqual(before);
    } finally { await fresh.close(); }
  } finally { await context.setOffline(false); }
});
