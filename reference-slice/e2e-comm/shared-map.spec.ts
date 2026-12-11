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
// `serviceWorkers: "block"` where a step intercepts the app's own requests: Playwright does not route
// requests that a service worker intercepts, and in WebKit the app's worker sees every request of the page
// it controls (https://github.com/microsoft/playwright/issues/1090).
async function person(browser: Browser, email: string, project: string, serviceWorkers: "allow" | "block" = "allow"): Promise<{ ctx: BrowserContext; page: Page }> {
  const use = test.info().project.use;
  const phone = project.startsWith("mobile");
  const ctx = await browser.newContext({
    userAgent: use.userAgent, isMobile: use.isMobile, hasTouch: use.hasTouch, deviceScaleFactor: 1,
    viewport: project === "mobile-chromium" ? { width: 390, height: 844 } : phone ? use.viewport : { width: 1280, height: 800 },
    locale: "nb-NO", timezoneId: "Europe/Oslo", serviceWorkers,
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
const editor = (page: Page) => page.getByRole("region", { name: "Valgt element" });
const shareDialog = (page: Page) => page.getByRole("dialog", { name: "Del med gruppe" });
const bar = (page: Page) => page.locator(".workspace-bar");
async function pulled(owner: APIRequestContext, ws: string) {
  // Every pull names the caller's current membership (GC-PROD-02).
  const generation = ((await (await owner.get("/api/workspaces")).json()) as { id: string; generation: string }[]).find(w => w.id === ws)?.generation ?? "";
  const r = await owner.get(`/api/workspaces/${ws}/pull?since=0`, { headers: { "x-gc-member-generation": generation } });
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
async function moreDetails(page: Page) {
  const details = editor(page).locator("details.more-details");
  if (!(await details.evaluate(d => (d as HTMLDetailsElement).open))) await details.locator("summary").first().click();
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
  // Compact by default: no repeated "not shared" lines under each row.
  await expect(D.locator("[data-share-item]", { hasText: "Møteplass" })).toContainText("Ved brua");
  await expect(D.locator(".share-kept")).toHaveCount(0);
  await shot(ada.page, "21-share-dialog", p);
  // Open a row: everything its copy carries, with a switch for each optional value.
  await D.getByRole("button", { name: "Vis alt som deles: Ta med kart" }).click();
  const task = D.locator("[data-share-item]", { hasText: "Ta med kart" });
  await expect(task.getByRole("checkbox", { name: "Prioritet" })).toBeChecked();
  await expect(task.locator(".share-detail")).toContainText("Høy");
  await task.getByRole("checkbox", { name: "Frist" }).uncheck();
  await expect(task.locator(".share-field.is-left")).toContainText("Frist");
  await shot(ada.page, "21b-share-details", p);
  await checkLayout(ada.page);
  await D.getByRole("button", { name: "Vis alt som deles: Møteplass" }).click();
  const place = D.locator("[data-share-item]", { hasText: "Møteplass" });
  await expect(place.locator(".share-detail")).toContainText("Brua");
  await expect(place.locator(".share-detail")).toContainText("59.9556, 11.0496");
  await D.getByRole("button", { name: "Del kopi" }).click();
  await expect(D.getByRole("status")).toHaveText(`Delt med ${turlag}.`);
  const shared = await pulled(anna, g1);
  expect(shared.map(i => i.title).sort()).toEqual(["Møteplass", "Ta med kart"]);
  // Kept on purpose: priority and place name. Left out: the deadline. Never: reference and order.
  expect(shared.find(i => i.title === "Ta med kart")).toMatchObject({ priority: "high" });
  expect(shared.find(i => i.title === "Møteplass")).toMatchObject({ locationLabel: "Brua" });
  for (const i of shared) for (const key of ["dueAt", "referenceName", "sortKey"]) expect(i[key] ?? null).toBeNull();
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
  // The group's task has its own deadline and priority (GC-ADR-005 A20).
  await list(ada.page).getByRole("button", { name: /Ta med kart/ }).click();
  await moreDetails(ada.page);
  await expect(editor(ada.page).getByLabel("Prioritet")).toHaveValue("high");
  await editor(ada.page).getByLabel("Frist", { exact: true }).and(ada.page.locator("input")).fill("2027-01-09T08:00");
  await shot(ada.page, "23b-group-task", p);
  await save(ada.page);
  await expect.poll(async () => (await pulled(anna, g1)).find(i => i.title === "Ta med kart")?.dueAt ?? null, { timeout: 20_000 }).not.toBeNull();
  await list(ada.page).getByRole("button", { name: /Møteplass/ }).click();
  await editor(ada.page).getByLabel("Tittel").fill("Møteplass nord");
  await save(ada.page);
  await expect.poll(async () => (await pulled(anna, g1)).find(i => i.id === g1Point.id)?.title, { timeout: 20_000 }).toBe("Møteplass nord");
  expect((await pulled(anna, g2))[0].title).toBe("Møteplass");
  await shot(ada.page, "24-group-list", p);
  await checkLayout(ada.page);
  // The group's ordinary Plan overview (binding reference "shared planning"): one compact row per task
  // with its status, priority and deadline, not only the editor.
  await tab(ada.page, "Plan");
  const planRow = ada.page.locator('[data-perspective="plan"] .task-row').filter({ hasText: "Ta med kart" });
  await expect(planRow).toContainText("Prioritet: Høy");
  await expect(planRow).toContainText("Frist:");
  await expect(planRow.getByRole("button", { name: /Ta med kart/ }).first()).toBeVisible();
  await shot(ada.page, "24b-group-plan", p);
  await tab(ada.page, "Liste");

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
  // One connectivity indicator: the header does not repeat it; freshness and unsent changes below.
  await expect(ada.page.locator(".status-chip")).not.toContainText("Frakoblet");
  await expect(bar(ada.page).locator(".workspace-freshness")).toContainText(/Sist oppdatert .*1 endring ikke sendt/);
  await shot(ada.page, "25-group-offline", p);
  await list(bo.page).getByRole("button", { name: /Møteplass nord/ }).click();
  await editor(bo.page).getByLabel("Notat").fill("Ved kiosken");
  await save(bo.page);
  await expect.poll(async () => (await pulled(anna, g1)).find(i => i.id === g1Point.id)?.note, { timeout: 20_000 }).toBe("Ved kiosken");
  await ada.ctx.setOffline(false);
  const review = bar(ada.page).getByRole("button", { name: "1 endring trenger valg" });
  await expect.poll(async () => { await bar(ada.page).locator(".workspace-sync").click(); return review.count(); }, { timeout: 30_000 }).toBe(1);
  await review.click();
  const R = ada.page.getByRole("dialog", { name: "Velg endring" });
  // One disputed value: both versions straight away, nothing chosen yet, one action.
  await expect(R.getByRole("radio")).toHaveCount(2);
  await expect(R.getByRole("radio", { name: /Din versjon.*Ved den gamle brua/ })).not.toBeChecked();
  await expect(R.getByRole("radio", { name: /Gruppens versjon.*Ved kiosken/ })).not.toBeChecked();
  await expect(R.getByRole("button", { name: "Behold valgt" })).toBeDisabled();
  await R.getByRole("radio", { name: /Gruppens versjon/ }).check();
  await shot(ada.page, "26-group-conflict", p);
  await checkLayout(ada.page);
  await R.getByRole("button", { name: "Behold valgt" }).click();
  await expect(R).toContainText("Du beholdt gruppens versjon.");
  await R.getByRole("button", { name: "Lukk" }).click();
  await expect(review).toHaveCount(0);
  expect((await pulled(anna, g1)).find(i => i.id === g1Point.id)?.note).toBe("Ved kiosken");

  // 8. Bo is removed: the group's map and its local copy are gone at the next update.
  const people = (await (await anna.get(`/api/workspaces/${g1}/people`)).json()).people as any[];
  const boId = people.find(x => x.name === "Bo").id;
  expect((await anna.delete(`/api/workspaces/${g1}/members/${boId}`)).status()).toBe(204);
  // The next automatic update must remove access without the person pressing a control.
  // A forced sync click here can race the successful navigation to Mitt kart, destroying
  // its own target while Playwright is still scrolling (run 48495487188, attempt 1).
  await expect(bo.page.getByText(`Du er ikke lenger med i ${turlag}.`)).toBeVisible({ timeout: 20_000 });
  await expect(bar(bo.page)).toHaveCount(1);
  // With no remaining groups the personal map shows the notice-only bar, not the selector.
  await expect.poll(() => new URL(bo.page.url()).searchParams.get("gc-group")).toBeNull();
  await expect(bo.page.locator(".workspace-bar.is-group")).toHaveCount(0);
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

test("partial outcomes, undo, a new membership while offline, role changes and account changes", async ({ browser }, info) => {
  test.setTimeout(240_000);
  const p = info.project.name;
  const mail = (n: string) => `${p}-sm2-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const lag = "Fjellag " + p.split("-")[0];
  const g = (await (await anna.post("/api/workspaces", { data: { name: lag, kind: "shared" } })).json()).id;
  for (const n of ["eva", "finn"]) expect((await anna.post(`/api/workspaces/${g}/invitations`, { data: { email: mail(n), role: "member" } })).status()).toBe(201);
  for (const [n, name] of [["eva", "Eva"], ["finn", "Finn"]]) await (await api(mail(n), name)).dispose();
  const eva = await person(browser, mail("eva"), p, "block");
  await eva.page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db, now = new Date().toISOString();
    const base = { workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false, createdBy: "local-user", updatedBy: "local-user",
      createdAt: now, updatedAt: now, syncState: "pending", style: { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 }, verification: "unverified", observedAt: null, validUntil: null };
    const place = crypto.randomUUID();
    await db.items.add({ ...base, id: place, kind: "point", geometry: { type: "Point", coordinates: [11.05, 59.95] }, title: "Leirplass", note: "", sourceType: "own_observation", workStatus: "none" });
    await db.items.add({ ...base, id: crypto.randomUUID(), kind: "task", geometry: null, title: "Sett opp telt", note: "", sourceType: "plan", workStatus: "open", relatedItemId: place, priority: "normal" });
    await db.items.add({ ...base, id: crypto.randomUUID(), kind: "line", geometry: { type: "LineString", coordinates: [[11, 59.9], [11.02, 59.93], [11.05, 59.95]] }, title: "Rute opp",
      note: "", sourceType: "plan", workStatus: "none", waypointNames: [{ position: [11.02, 59.93], name: "Bekken" }] });
  });
  await eva.page.reload(); await ready(eva.page);
  const D = shareDialog(eva.page);

  // 1. The group's answer is lost after it took the copies: "not confirmed", and a retry makes no second copy.
  await tab(eva.page, "Liste");
  await list(eva.page).getByRole("button", { name: "Del med gruppe" }).click();
  await D.getByRole("button", { name: "Velg alle" }).click();
  let drop = true, reached = false;
  await eva.page.route("**/api/workspaces/*/push", async route => {
    if (!drop) return route.continue();
    await route.fetch(); reached = true; drop = false; await route.abort("connectionreset");
  });
  await D.getByRole("button", { name: "Del kopi" }).click();
  await expect.poll(() => reached, { message: "the push was intercepted and reached the server" }).toBe(true);
  const unconfirmed = D.locator('[data-share-state="uncertain"]');
  await expect(unconfirmed).toContainText("Ikke bekreftet");
  for (const n of ["Rute opp", "Sett opp telt", "Leirplass"]) await expect(unconfirmed).toContainText(n);
  await expect(unconfirmed.locator(".share-count")).toHaveText("3");
  await shot(eva.page, "27-share-not-confirmed", p);
  await checkLayout(eva.page);
  await D.getByRole("button", { name: "Prøv igjen (3)" }).click();
  await expect(D.getByRole("status")).toHaveText(`Delt med ${lag}.`);
  await eva.page.unroute("**/api/workspaces/*/push");
  const copies = await pulled(anna, g);
  expect(copies).toHaveLength(3);
  // Links and stop names follow the copies, pointing at the group's own records.
  const tent = copies.find(i => i.title === "Sett opp telt"), camp = copies.find(i => i.title === "Leirplass");
  expect(tent).toMatchObject({ relatedItemId: camp.id, priority: "normal" });
  expect(copies.find(i => i.title === "Rute opp").waypointNames).toEqual([{ position: [11.02, 59.93], name: "Bekken" }]);
  await D.getByRole("button", { name: "Lukk" }).last().click();

  // 2. A deletion on the group's map waits for Angre; another sync caller does not send it early.
  await openGroupMap(eva.page, g);
  await tab(eva.page, "Liste");
  await list(eva.page).getByRole("button", { name: /Leirplass/ }).click();
  await editor(eva.page).getByRole("button", { name: "Slett", exact: true }).click();
  const deletedAt = Date.now();
  // A second tab on the same map syncs on its own as it opens; the deletion still waits.
  const second = await eva.ctx.newPage();
  await second.goto(`/?gc-group=${g}`); await ready(second);
  await bar(eva.page).locator(".workspace-sync").click();
  await eva.page.waitForTimeout(1000);
  expect(Date.now() - deletedAt).toBeLessThan(9_000);
  expect((await pulled(anna, g)).find(i => i.id === camp.id)?.deleted).toBe(false);
  await second.close();
  await eva.page.locator(".toast").getByRole("button", { name: "Angre", exact: true }).click();
  await eva.page.waitForTimeout(12_000);
  await bar(eva.page).locator(".workspace-sync").click();
  await eva.page.waitForTimeout(1500);
  expect((await pulled(anna, g)).find(i => i.id === camp.id)?.deleted).toBe(false);

  // 3. Finn edits offline, is removed and invited again: the old change is not sent under the new membership.
  const finn = await person(browser, mail("finn"), p, "block");
  await openGroupMap(finn.page, g);
  await tab(finn.page, "Liste");
  await finn.ctx.setOffline(true);
  await list(finn.page).getByRole("button", { name: /Rute opp/ }).click();
  await editor(finn.page).getByLabel("Tittel").fill("Endret før fjerning");
  await save(finn.page);
  const people = (await (await anna.get(`/api/workspaces/${g}/people`)).json()).people as any[];
  const finnId = people.find(x => x.name === "Finn").id;
  expect((await anna.delete(`/api/workspaces/${g}/members/${finnId}`)).status()).toBe(204);
  expect((await anna.post(`/api/workspaces/${g}/invitations`, { data: { email: mail("finn"), role: "member" } })).status()).toBe(201);
  const inv = (await (await finn.page.request.get("/api/invitations")).json()).find((i: any) => i.workspace.id === g);
  expect((await finn.page.request.post(`/api/invitations/${inv.id}/accept`, { headers: { origin: BASE } })).ok()).toBe(true);
  await finn.ctx.setOffline(false);
  await expect(finn.page.getByText("1 endring fra før du ble lagt til på nytt ble ikke sendt.")).toBeVisible({ timeout: 40_000 });
  expect((await pulled(anna, g)).some(i => i.title === "Endret før fjerning")).toBe(false);
  await expect(bar(finn.page)).toHaveAttribute("data-workspace", "group");

  // 4. Anna makes Eva a viewer: Eva's map follows the new role.
  const evaId = people.find(x => x.name === "Eva").id;
  expect((await anna.patch(`/api/workspaces/${g}/members/${evaId}`, { data: { role: "viewer" } })).ok()).toBe(true);
  await expect.poll(async () => { await bar(eva.page).locator(".workspace-sync").click().catch(() => undefined); return bar(eva.page).getByText("Bare lesing").count(); }, { timeout: 45_000 }).toBe(1);
  await tab(eva.page, "Liste");
  await expect(list(eva.page).getByRole("button", { name: "Legg til notat" })).toHaveCount(0);

  // 5. Account changes: another tab signs out; the group's map closes here too, and a remembered
  // account never opens for a different signed-in account when the group list cannot be fetched.
  const other = await eva.ctx.newPage();
  await other.goto("/"); await ready(other);
  await other.evaluate(async () => { await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); localStorage.removeItem("gc-group-access-v1"); });
  await expect(eva.page.getByText("Dette kartet er ikke tilgjengelig.")).toBeVisible({ timeout: 20_000 });
  await other.close();
  const rememberedFinn = await finn.page.evaluate(() => localStorage.getItem("gc-group-access-v1"));
  expect(rememberedFinn).toContain(g);
  const r = await eva.page.request.post("/api/auth/sign-in/email", { data: { email: mail("eva"), password: PASSWORD }, headers: { origin: BASE } });
  expect(r.ok()).toBe(true);
  await eva.page.evaluate(v => localStorage.setItem("gc-group-access-v1", v!), rememberedFinn);
  await eva.page.route("**/api/workspaces", route => route.abort("internetdisconnected"));
  await eva.page.goto(`/?gc-group=${g}`);
  await expect(eva.page.getByText("Dette kartet er ikke tilgjengelig.")).toBeVisible();
  await eva.page.unroute("**/api/workspaces");
  // 6. The map loading line: compact, over the map, the perspectives still there.
  const loading = await finn.ctx.newPage();
  await loading.route("**/*.pmtiles*", () => undefined);
  await loading.goto("/"); await ready(loading);
  await expect(loading.locator(".map-state")).toHaveText("Kartet lastes …");
  await expect(loading.locator(".map-state").getByRole("button")).toHaveCount(0);
  await shot(loading, "28-map-loading", p);
  await loading.close();
  for (const x of [eva, finn]) await x.ctx.close();
  await anna.dispose();
});

test("one share with every kind of result: shared, waiting, not confirmed and not shared", async ({ browser }, info) => {
  test.setTimeout(180_000);
  const p = info.project.name;
  const mail = (n: string) => `${p}-sm4-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const lag = "Vaktlag " + p.split("-")[0];
  const g = (await (await anna.post("/api/workspaces", { data: { name: lag, kind: "shared" } })).json()).id;
  expect((await anna.post(`/api/workspaces/${g}/invitations`, { data: { email: mail("eva"), role: "member" } })).status()).toBe(201);
  await (await api(mail("eva"), "Eva")).dispose();
  const eva = await person(browser, mail("eva"), p, "block");
  // Seven items. "Møteplass" is a long recorded track, larger than one push may carry with others, so the
  // copies after it wait for the next push: the client's own batching, nothing staged.
  await eva.page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db, t0 = Date.parse("2026-12-06T08:00:00Z");
    const at = (i: number) => new Date(t0 + i * 60_000).toISOString();
    const base = (i: number) => ({ workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false, createdBy: "local-user", updatedBy: "local-user",
      createdAt: at(i), updatedAt: at(i), syncState: "pending", style: { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 },
      verification: "unverified", observedAt: null, validUntil: null, note: "", sourceType: "own_observation", workStatus: "none" });
    const point = (i: number, title: string, x: number) => ({ ...base(i), id: crypto.randomUUID(), kind: "point", title, geometry: { type: "Point", coordinates: [11.0 + x, 59.95] } });
    const track = Array.from({ length: 90_000 }, (_, k) => [11.0 + k * 1e-6 + 0.0000001234, 59.9 + Math.sin(k / 500) * 0.01 + 0.0000005678]);
    const items = [point(0, "Samlingssted", 0.01), point(1, "Utstyr", 0.02),
      { ...base(2), id: crypto.randomUUID(), kind: "line", title: "Rute", geometry: { type: "LineString", coordinates: [[11, 59.9], [11.02, 59.93]] } },
      point(3, "Vannpost", 0.03),
      { ...base(4), id: crypto.randomUUID(), kind: "line", title: "Møteplass", geometry: { type: "LineString", coordinates: track } },
      point(5, "Matlager", 0.04),
      { ...base(6), id: crypto.randomUUID(), kind: "line", title: "Alternativ rute", geometry: { type: "LineString", coordinates: [[11, 59.91], [11.03, 59.94]] } }];
    for (const it of items) await db.items.add(it);
  });
  await eva.page.reload(); await ready(eva.page);
  const D = shareDialog(eva.page);
  await tab(eva.page, "Liste");
  await list(eva.page).getByRole("button", { name: "Del med gruppe" }).click();
  await D.getByRole("button", { name: "Velg alle" }).click();
  // First push: the group refuses "Vannpost" (it arrives carrying a field only Mitt kart may have), takes the rest of
  // that push, and "Møteplass" onwards wait. Second push (Prøv igjen): the answer is lost.
  let pushes = 0;
  await eva.page.route("**/api/workspaces/*/push", async route => {
    pushes++;
    if (pushes === 1) {
      const body = JSON.parse(route.request().postData()!);
      for (const op of body.ops) if (op.fields?.title === "Vannpost") op.fields.copiedFrom = "Mitt kart";
      return route.fulfill({ response: await route.fetch({ postData: JSON.stringify(body) }) });
    }
    if (pushes === 2) return route.abort("connectionreset");
    return route.continue();
  });
  await D.getByRole("button", { name: "Del kopi" }).click();
  const state = (s: string) => D.locator(`[data-share-state="${s}"]`);
  await expect(state("refused")).toContainText("Vannpost");
  await expect(state("shared")).toContainText("Samlingssted, Utstyr, Rute");
  await expect(state("queued")).toContainText("Møteplass, Matlager, Alternativ rute");
  await D.getByRole("button", { name: "Prøv igjen (3)" }).click();
  await expect(state("uncertain")).toBeVisible();
  // All four, each with its names and count; retry covers the waiting and the unconfirmed copies.
  const lines = await D.locator("[data-share-state]").evaluateAll(xs => xs.map(x => [x.getAttribute("data-share-state"), x.querySelector("strong")?.textContent,
    x.querySelector(".meta-line")?.textContent, x.querySelector(".share-count")?.textContent]));
  expect(lines).toEqual([["shared", "Delt", "Samlingssted, Utstyr, Rute", "3"], ["queued", "Venter", "Matlager, Alternativ rute", "2"],
    ["uncertain", "Ikke bekreftet", "Møteplass", "1"], ["refused", "Ikke delt", "Vannpost", "1"]]);
  const open = D.getByRole("link", { name: `Åpne ${lag}` }), retry = D.getByRole("button", { name: "Prøv igjen (3)" });
  await expect(open).toBeVisible(); await expect(retry).toBeVisible();
  // The group link starts the row and Prøv igjen ends it, also where they wrap.
  const [lb, rb, db] = [(await open.boundingBox())!, (await retry.boundingBox())!, (await D.locator(".share-result-actions").boundingBox())!];
  expect(lb.x - db.x).toBeLessThan(2);
  expect(db.x + db.width - (rb.x + rb.width)).toBeLessThan(2);
  await checkLayout(eva.page);
  await shot(eva.page, "27c-share-four-states", p);
  await eva.page.unroute("**/api/workspaces/*/push");
  await eva.ctx.close();
  await anna.dispose();
});
