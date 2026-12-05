// "Del med gruppe" and the group's map, with real accounts against the real API and database.
// Ada shares copies of personal items, works on the group's map with Bo, meets a conflict and
// goes offline; Kim can only look; Bo is removed and loses the map. Synthetic accounts only.
// Screenshots for review are written when GC_COMM_SHOTS is set.
import { test, expect, request as pwRequest, type APIRequestContext, type Browser, type Page, type BrowserContext } from "@playwright/test";
import { horizontalOverflow, brokenAriaRefs, labelInNameViolations, axeViolations } from "../e2e/a11y/structure.ts";

const BASE = "http://localhost:4173";
const PASSWORD = "correct horse battery";
const shots = process.env.GC_COMM_SHOTS;

async function api(email: string, name: string) {
  const ctx = await pwRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  let r = await ctx.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD } });
  if (!r.ok()) r = await ctx.post("/api/auth/sign-up/email", { data: { email, password: PASSWORD, name } });
  expect(r.ok(), await r.text()).toBe(true);
  return ctx;
}
/** The person's own browser, signed in through Settings-free API sign-in sharing the browser's cookie jar. */
async function person(browser: Browser, email: string, project: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const use = test.info().project.use;
  const phone = project.startsWith("mobile");
  const ctx = await browser.newContext({
    userAgent: use.userAgent, isMobile: use.isMobile, hasTouch: use.hasTouch, deviceScaleFactor: 1,
    viewport: project === "mobile-chromium" ? { width: 390, height: 844 } : phone ? use.viewport : { width: 1280, height: 800 },
    locale: "nb-NO", timezoneId: "Europe/Oslo",
  });
  const page = await ctx.newPage();
  await page.goto("/");
  await ready(page);
  const r = await page.request.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD }, headers: { origin: BASE } });
  expect(r.ok()).toBe(true);
  await page.reload();
  await ready(page);
  return { ctx, page };
}
const ready = (page: Page) => page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
// Switching maps loads a new page; wait for that page, not the one being left (it is ready too).
async function navigates(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => { (window as any).__gcLeaving = true; });
  await action();
  await page.waitForFunction(() => !(window as any).__gcLeaving && !!(window as any).__gcWorkspace?.db);
}
const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name, exact: true }).click();
const list = (page: Page) => page.getByRole("region", { name: "Liste" });
const editor = (page: Page) => page.getByRole("region", { name: "Valgt objekt" });
const shareDialog = (page: Page) => page.getByRole("dialog", { name: "Del med gruppe" });
const bar = (page: Page) => page.locator(".workspace-bar");
async function pulled(owner: APIRequestContext, ws: string) {
  const r = await owner.get(`/api/workspaces/${ws}/pull?since=0`);
  expect(r.ok()).toBe(true);
  return (await r.json()).items as any[];
}
async function openGroupMap(page: Page, ws: string) {
  await page.goto(`/?gc-group=${ws}`);
  await ready(page);
  await expect(bar(page)).toHaveAttribute("data-workspace", "group");
}
async function save(page: Page) {
  await editor(page).getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
}
/** Rows of the account's local copy of one group, read straight from the browser database. */
const localRows = (page: Page, ws: string) => page.evaluate(async ws => {
  const session = await (await fetch("/api/auth/get-session")).json().catch(() => null);
  const ids = session?.user?.id ? [session.user.id] : [];
  const name = "green-core-account-v1:" + ids[0];
  if (!(await indexedDB.databases()).some(d => d.name === name)) return 0;
  return await new Promise<number>(resolve => {
    const open = indexedDB.open(name);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(["items", "outbox", "recovery"], "readonly");
      const counts = ["items", "outbox", "recovery"].map(s => tx.objectStore(s).index("workspaceId").count(ws));
      tx.oncomplete = () => { resolve(counts.reduce((n, c) => n + c.result, 0)); db.close(); };
    };
  });
}, ws);
async function shot(page: Page, name: string, project: string) {
  if (!shots) return;
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    await page.screenshot({ path: `${shots}/${project}-${name}-${theme}.png` });
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
}
async function checkLayout(page: Page) {
  const overflow = await horizontalOverflow(page);
  expect(overflow.scrollWidth, overflow.offenders.join("; ")).toBeLessThanOrEqual(overflow.vw);
  expect(await brokenAriaRefs(page)).toEqual([]);
  expect(await labelInNameViolations(page)).toEqual([]);
  expect(await axeViolations(page)).toEqual([]);
}

test("share copies with a group and keep working on the group's map", async ({ browser }, info) => {
  test.setTimeout(240_000);
  const p = info.project.name;
  const mail = (n: string) => `${p}-sm-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const turlag = "Turlag " + p.split("-")[0], hytta = "Hytta " + p.split("-")[0];
  const g1 = (await (await anna.post("/api/workspaces", { data: { name: turlag, kind: "shared" } })).json()).id;
  const g2 = (await (await anna.post("/api/workspaces", { data: { name: hytta, kind: "shared" } })).json()).id;
  for (const [ws, n, role] of [[g1, "ada", "member"], [g2, "ada", "member"], [g1, "bo", "member"], [g1, "kim", "viewer"]])
    expect((await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: mail(n!), role } })).status()).toBe(201);
  for (const [n, name] of [["ada", "Ada"], ["bo", "Bo"], ["kim", "Kim"]]) await (await api(mail(n), name)).dispose();

  // Ada's personal map: a meeting point and a task with a private deadline and priority.
  const ada = await person(browser, mail("ada"), p);
  await ada.page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db, now = new Date().toISOString();
    const base = { workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false, createdBy: "local-user", updatedBy: "local-user",
      createdAt: now, updatedAt: now, syncState: "pending", style: { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 }, verification: "unverified", observedAt: null, validUntil: null };
    await db.items.add({ ...base, id: crypto.randomUUID(), kind: "point", geometry: { type: "Point", coordinates: [11.0496, 59.9556] }, title: "Møteplass", note: "Ved brua",
      sourceType: "own_observation", workStatus: "none", locationLabel: "Brua" });
    await db.items.add({ ...base, id: crypto.randomUUID(), kind: "task", geometry: null, title: "Ta med kart", note: "", sourceType: "plan", workStatus: "open",
      priority: "high", dueAt: "2027-01-10T08:00:00.000Z" });
  });
  await ada.page.reload(); await ready(ada.page);
  await expect(bar(ada.page)).toHaveAttribute("data-workspace", "personal");
  await expect(bar(ada.page).getByRole("button", { name: "Velg kart: Mitt kart" })).toBeVisible();
  await shot(ada.page, "20-personal-map-selector", p);

  // 1. Cancel sends nothing.
  await tab(ada.page, "Liste");
  await list(ada.page).getByRole("button", { name: "Del med gruppe" }).click();
  const D = shareDialog(ada.page);
  await expect(D).toBeVisible();
  await D.getByRole("checkbox", { name: /Møteplass/ }).check();
  await D.getByRole("button", { name: "Avbryt" }).click();
  await expect(D).toHaveCount(0);
  expect(await pulled(anna, g1)).toEqual([]);
  expect(await localRows(ada.page, g1)).toBe(0);

  // 2. Choose the group and the items, see what goes along, share.
  await list(ada.page).getByRole("button", { name: "Del med gruppe" }).click();
  await D.getByLabel("Gruppe").selectOption({ label: turlag });
  await D.getByRole("button", { name: "Velg alle" }).click();
  await expect(D.locator(".comm-audience")).toHaveText(`2 elementer deles med ${turlag}`);
  await expect(D.locator("[data-share-item]", { hasText: "Ta med kart" })).toContainText("Deles ikke: prioritet, frist");
  await expect(D.locator("[data-share-item]", { hasText: "Møteplass" })).toContainText("Ved brua");
  await expect(D.locator("[data-share-item]", { hasText: "Møteplass" })).toContainText("Deles ikke: stedsnavn");
  await shot(ada.page, "21-share-dialog", p);
  await checkLayout(ada.page);
  await D.getByRole("button", { name: "Del kopi" }).click();
  await expect(D.getByRole("status")).toHaveText(`Delt med ${turlag}.`);
  const shared = await pulled(anna, g1);
  expect(shared.map(i => i.title).sort()).toEqual(["Møteplass", "Ta med kart"]);
  for (const i of shared) for (const key of ["priority", "dueAt", "locationLabel", "referenceName", "sortKey"]) expect(i[key] ?? null).toBeNull();
  await shot(ada.page, "22-share-done", p);
  await D.getByRole("button", { name: "Lukk" }).last().click();

  // 3. The same point to the second group: an independent copy.
  await list(ada.page).getByRole("button", { name: "Del med gruppe" }).click();
  await D.getByLabel("Gruppe").selectOption({ label: hytta });
  await D.getByRole("checkbox", { name: /Møteplass/ }).check();
  await expect(D.locator(".comm-audience")).toHaveText(`1 element deles med ${hytta}`);
  await D.getByRole("button", { name: "Del kopi" }).click();
  await expect(D.getByRole("status")).toHaveText(`Delt med ${hytta}.`);
  const other = await pulled(anna, g2);
  expect(other.map(i => i.title)).toEqual(["Møteplass"]);
  const g1Point = shared.find(i => i.title === "Møteplass");
  expect(other[0].id).not.toBe(g1Point.id);
  const originals = await ada.page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).map((i: any) => i.id));
  expect(originals).not.toContain(g1Point.id);

  // 4. Open the group's map from the result. Its personal fields are not offered; edits go to the group.
  await navigates(ada.page, () => D.getByRole("link", { name: `Åpne ${hytta}` }).click());
  await expect(bar(ada.page)).toHaveAttribute("data-workspace", "group");
  await expect(bar(ada.page).getByRole("button", { name: `Velg kart: ${hytta}` })).toBeVisible();
  await bar(ada.page).getByRole("button", { name: `Velg kart: ${hytta}` }).click();
  await navigates(ada.page, () => ada.page.getByRole("menuitemradio", { name: turlag }).click());
  await expect(bar(ada.page).getByRole("button", { name: `Velg kart: ${turlag}` })).toBeVisible();
  await expect(bar(ada.page).locator(".workspace-sync")).toContainText("Oppdatert");
  await ada.page.waitForFunction(() => !!(window as any).__gc?.ready);
  await shot(ada.page, "23-group-map", p);
  await tab(ada.page, "Liste");
  await list(ada.page).getByRole("button", { name: /Ta med kart/ }).click();
  await expect(editor(ada.page).getByLabel("Prioritet")).toHaveCount(0);
  await expect(editor(ada.page).getByText("Frist", { exact: false })).toHaveCount(0);
  await editor(ada.page).getByRole("button", { name: "Lukk" }).click();
  await list(ada.page).getByRole("button", { name: /Møteplass/ }).click();
  await editor(ada.page).getByLabel("Tittel").fill("Møteplass nord");
  await save(ada.page);
  await expect.poll(async () => (await pulled(anna, g1)).find(i => i.id === g1Point.id)?.title, { timeout: 20_000 }).toBe("Møteplass nord");
  expect((await pulled(anna, g2))[0].title).toBe("Møteplass");
  await shot(ada.page, "24-group-list", p);
  await checkLayout(ada.page);

  // 5. Bo, also in the group, sees it and adds a note; Ada gets it.
  const bo = await person(browser, mail("bo"), p);
  await openGroupMap(bo.page, g1);
  await tab(bo.page, "Liste");
  await expect(list(bo.page).getByRole("button", { name: /Møteplass nord/ })).toBeVisible();
  await list(bo.page).getByRole("button", { name: "Legg til notat" }).click();
  await editor(bo.page).getByLabel("Tittel").fill("Bo sitt notat");
  await save(bo.page);
  await expect.poll(async () => { await bar(ada.page).locator(".workspace-sync").click(); return list(ada.page).getByRole("button", { name: /Bo sitt notat/ }).count(); }, { timeout: 30_000 }).toBe(1);

  // 6. Kim can look but not change anything.
  const kim = await person(browser, mail("kim"), p);
  await openGroupMap(kim.page, g1);
  await expect(bar(kim.page)).toContainText("Bare lesing");
  await expect(kim.page.getByRole("button", { name: "Legg til" })).toHaveCount(0);
  await tab(kim.page, "Liste");
  await expect(list(kim.page).getByRole("button", { name: "Legg til notat" })).toHaveCount(0);
  await list(kim.page).getByRole("button", { name: /Møteplass nord/ }).click();
  await expect(editor(kim.page).getByRole("button", { name: "Lagre", exact: true })).toHaveCount(0);
  await expect(editor(kim.page).getByLabel("Tittel")).toBeDisabled();

  // 7. Ada edits offline while Bo changes the same note: the change waits, then asks for a choice.
  await ada.ctx.setOffline(true);
  await list(ada.page).getByRole("button", { name: /Møteplass nord/ }).click();
  await editor(ada.page).getByLabel("Notat").fill("Ved den gamle brua");
  await save(ada.page);
  await expect(bar(ada.page).locator(".workspace-sync")).toContainText("Uten nett", { timeout: 20_000 });
  await shot(ada.page, "25-group-offline", p);
  await list(bo.page).getByRole("button", { name: /Møteplass nord/ }).click();
  await editor(bo.page).getByLabel("Notat").fill("Ved kiosken");
  await save(bo.page);
  await expect.poll(async () => (await pulled(anna, g1)).find(i => i.id === g1Point.id)?.note, { timeout: 20_000 }).toBe("Ved kiosken");
  await ada.ctx.setOffline(false);
  const review = bar(ada.page).getByRole("button", { name: "1 endring trenger valg" });
  await expect.poll(async () => { await bar(ada.page).locator(".workspace-sync").click(); return review.count(); }, { timeout: 30_000 }).toBe(1);
  await review.click();
  const R = ada.page.getByRole("dialog", { name: "Endringer som trenger valg" });
  await R.locator("summary").first().click();
  await expect(R).toContainText("Noen andre endret dette samtidig");
  await shot(ada.page, "26-group-conflict", p);
  await checkLayout(ada.page);
  await R.getByRole("button", { name: "Behold gruppens versjon" }).click();
  await expect(R).toContainText("Du beholdt gruppens versjon.");
  await R.getByRole("button", { name: "Lukk" }).click();
  await expect(review).toHaveCount(0);
  expect((await pulled(anna, g1)).find(i => i.id === g1Point.id)?.note).toBe("Ved kiosken");

  // 8. Bo is removed: the group's map and its local copy are gone at the next update.
  const people = (await (await anna.get(`/api/workspaces/${g1}/people`)).json()).people as any[];
  const boId = people.find(x => x.name === "Bo").id;
  expect((await anna.delete(`/api/workspaces/${g1}/members/${boId}`)).status()).toBe(204);
  await bar(bo.page).locator(".workspace-sync").click();
  await expect(bo.page.getByText(`Du er ikke lenger med i ${turlag}.`)).toBeVisible({ timeout: 20_000 });
  await expect(bar(bo.page)).toHaveCount(1);
  expect(await localRows(bo.page, g1)).toBe(0);
  await bo.page.goto(`/?gc-group=${g1}`);
  await expect(bo.page.getByText("Dette kartet er ikke tilgjengelig.")).toBeVisible();

  // 9. Signed out, the group's map does not open.
  await kim.page.evaluate(() => fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }));
  await kim.page.reload();
  await expect(kim.page.getByText("Logg inn for å se gruppens kart.")).toBeVisible();
  await navigates(kim.page, () => kim.page.getByRole("link", { name: "Til Mitt kart" }).click());

  // 10. Ada's own map is as it was: the original title, deadline and priority are still there.
  await bar(ada.page).getByRole("button", { name: `Velg kart: ${turlag}` }).click();
  await navigates(ada.page, () => ada.page.getByRole("menuitemradio", { name: "Mitt kart" }).click());
  await expect(bar(ada.page)).toHaveAttribute("data-workspace", "personal");
  const mine = await ada.page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).map((i: any) => [i.title, i.priority ?? null, i.dueAt ?? null, i.locationLabel ?? null]));
  expect(mine.sort()).toEqual([["Møteplass", null, null, "Brua"], ["Ta med kart", "high", "2027-01-10T08:00:00.000Z", null]]);
  for (const x of [ada, bo, kim]) await x.ctx.close();
  await anna.dispose();
});
