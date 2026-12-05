// Completing the group lifecycle (GC-ADR-005 A30–A32), with real accounts against the real API and database:
// the owner changes a member's role in Settings, a member copies a group's item to Mitt kart, and a member
// deletes their account. Synthetic accounts only. Screenshots for review are written when GC_COMM_SHOTS is set.
import { test, expect, request as pwRequest, type Browser, type Page } from "@playwright/test";
import { horizontalOverflow, brokenAriaRefs, labelInNameViolations, axeViolations } from "../e2e/a11y/structure.ts";

const BASE = "http://localhost:4173";
const PASSWORD = "correct horse battery";
const shots = process.env.GC_COMM_SHOTS;
const PERSONAL = "00000000-0000-4000-8000-000000000001";

async function api(email: string, name: string) {
  const ctx = await pwRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  let r = await ctx.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD } });
  if (!r.ok()) r = await ctx.post("/api/auth/sign-up/email", { data: { email, password: PASSWORD, name } });
  expect(r.ok(), await r.text()).toBe(true);
  return ctx;
}
const ready = (page: Page) => page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
async function person(browser: Browser, email: string, project: string) {
  const use = test.info().project.use, phone = project.startsWith("mobile");
  const ctx = await browser.newContext({ userAgent: use.userAgent, isMobile: use.isMobile, hasTouch: use.hasTouch, deviceScaleFactor: 1,
    viewport: project === "mobile-chromium" ? { width: 390, height: 844 } : phone ? use.viewport : { width: 1280, height: 800 },
    locale: "nb-NO", timezoneId: "Europe/Oslo" });
  const page = await ctx.newPage();
  await page.goto("/"); await ready(page);
  expect((await page.request.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD }, headers: { origin: BASE } })).ok()).toBe(true);
  await page.reload(); await ready(page);
  return { ctx, page };
}
const settings = (page: Page) => page.getByRole("dialog", { name: "Innstillinger" });
async function openSettings(page: Page) {
  if (!(await settings(page).count())) await page.getByRole("button", { name: "Innstillinger" }).click();
  await expect(settings(page)).toBeVisible();
  return settings(page);
}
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
const roleOf = async (ctx: Awaited<ReturnType<typeof api>>, ws: string) => ((await (await ctx.get("/api/workspaces")).json()) as any[]).find(w => w.id === ws)?.role;

test("change a role, copy to Mitt kart and delete an account", async ({ browser }, info) => {
  test.setTimeout(180_000);
  const p = info.project.name, mail = (n: string) => `${p}-lc-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const name = "Vaktlag " + p.split("-")[0];
  const ws = (await (await anna.post("/api/workspaces", { data: { name, kind: "shared" } })).json()).id as string;
  for (const n of ["ola", "ida"]) expect((await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: mail(n), role: "member" } })).status()).toBe(201);
  const ola = await api(mail("ola"), "Ola"), ida = await api(mail("ida"), "Ida");
  const generation = ((await (await anna.get("/api/workspaces")).json()) as any[]).find(w => w.id === ws).generation;
  const item = { type: "create", opId: crypto.randomUUID(), itemId: crypto.randomUUID(), clientTime: new Date().toISOString(),
    fields: { kind: "point", geometry: { type: "Point", coordinates: [11.05, 59.95] }, title: "Samlingssted", note: "Ved skolen",
      style: { fill: "#1971c2", fillOpacity: 0.3, stroke: "#1971c2", strokeWidth: 2 }, verification: "confirmed", sourceType: "reported_by_other",
      workStatus: "none", observedAt: null, validUntil: null, locationLabel: "Skolen" } };
  expect((await anna.post(`/api/workspaces/${ws}/push`, { data: { ops: [item] }, headers: { "x-gc-member-generation": generation } })).ok()).toBe(true);

  // 1. The owner gives Ola read-only access in Settings → Grupper → the group's page.
  const owner = await person(browser, "anna@example.test", p);
  const S = await openSettings(owner.page);
  await S.locator(`[data-group-row="${ws}"]`).click();
  const role = S.getByRole("combobox", { name: "Rolle for Ola" });
  await expect(role).toHaveValue("member");
  await role.selectOption("viewer");
  await expect(S.getByRole("status").filter({ hasText: "Ola: bare lesing." })).toBeVisible();
  await expect.poll(() => roleOf(ola, ws)).toBe("viewer");
  await expect(S.getByRole("combobox", { name: "Rolle for Ola" })).toHaveValue("viewer");
  await checkLayout(owner.page);
  await shot(owner.page, "30-settings-role", p);
  // Ida is not the owner: no role control in her view of the same group.
  const idaPage = await person(browser, mail("ida"), p);
  const SI = await openSettings(idaPage.page);
  await SI.locator(`[data-group-row="${ws}"]`).click();
  await expect(SI.getByText("Anna")).toBeVisible();
  await expect(SI.getByRole("combobox", { name: /^Rolle for/ })).toHaveCount(0);
  await idaPage.page.keyboard.press("Escape");

  // 2. Ida copies the group's meeting place to Mitt kart; the group's original stays as it is.
  await idaPage.page.goto(`/?gc-group=${ws}`); await ready(idaPage.page);
  await idaPage.page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  await idaPage.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: "Kopier til Mitt kart" }).click();
  const C = idaPage.page.getByRole("dialog", { name: "Kopier til Mitt kart" });
  await C.getByRole("checkbox", { name: /Samlingssted/ }).check();
  await expect(C).toContainText("1 element kopieres til Mitt kart");
  await checkLayout(idaPage.page);
  await shot(idaPage.page, "31-copy-to-my-map", p);
  await C.getByRole("button", { name: "Kopier", exact: true }).click();
  await expect(C.getByRole("status")).toContainText("1 element kopiert til Mitt kart.");
  await C.getByRole("link", { name: "Åpne Mitt kart" }).click();
  await ready(idaPage.page);
  const copies = await idaPage.page.evaluate(async ws => {
    const db = (window as any).__gcWorkspace.db;
    return (await db.items.toArray()).filter((i: any) => i.workspaceId !== ws);
  }, ws);
  const copy = copies.find((i: any) => i.title === "Samlingssted");
  expect(copy).toMatchObject({ workspaceId: PERSONAL, note: "Ved skolen", locationLabel: "Skolen", verification: "confirmed", createdBy: "local-user" });
  expect(copy.id).not.toBe(item.itemId);

  // 3. Ida deletes her account. Her personal map, with the copy, stays on the device.
  const S2 = await openSettings(idaPage.page);
  await S2.getByRole("button", { name: "Slett konto" }).click();
  const confirm = idaPage.page.getByRole("alertdialog", { name: "Slette kontoen?" });
  await expect(confirm).toContainText("Mitt kart på denne enheten beholdes.");
  await confirm.getByLabel("Passord").fill("not the password");
  await confirm.getByRole("button", { name: "Slett konto" }).click();
  await expect(confirm.getByRole("alert")).toContainText("Feil passord.");
  await checkLayout(idaPage.page);
  await shot(idaPage.page, "32-delete-account", p);
  await confirm.getByLabel("Passord").fill(PASSWORD);
  await confirm.getByRole("button", { name: "Slett konto" }).click();
  await expect(confirm).toHaveCount(0);
  await expect((await ida.get("/api/workspaces")).status()).toBe(401);
  await expect(settings(idaPage.page).getByRole("button", { name: "Logg inn" })).toBeVisible();
  expect(await idaPage.page.evaluate(() => localStorage.getItem("gc-group-access-v1"))).toBeNull();
  expect(await idaPage.page.evaluate(async () => (await indexedDB.databases()).filter(d => d.name?.startsWith("green-core-account-v1:")).length)).toBe(0);
  await idaPage.page.reload(); await ready(idaPage.page);
  expect(await idaPage.page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).some((i: any) => i.title === "Samlingssted"))).toBe(true);
  // The group keeps its item; Ida is no longer listed.
  const people = (await (await anna.get(`/api/workspaces/${ws}/people`)).json()).people as any[];
  expect(people.map(x => x.name)).not.toContain("Ida");
  // 4. Ola owns a group of his own: deleting the account is refused until he deletes that group himself.
  const olaGroup = (await (await ola.post("/api/workspaces", { data: { name: "Olas lag", kind: "shared" } })).json()).id as string;
  const olaPage = await person(browser, mail("ola"), p);
  const S3 = await openSettings(olaPage.page);
  await S3.getByRole("button", { name: "Slett konto" }).click();
  const blocked = olaPage.page.getByRole("alertdialog", { name: "Slette kontoen?" });
  await expect(blocked.getByRole("alert")).toContainText("Du eier Olas lag. Slett gruppen først, eller behold kontoen.");
  await expect(blocked.getByLabel("Passord")).toHaveCount(0);
  await blocked.getByRole("button", { name: "Lukk" }).click();
  await S3.locator(`[data-group-row="${olaGroup}"]`).click();
  await S3.getByRole("button", { name: "Slett gruppen" }).click();
  await olaPage.page.getByRole("alertdialog", { name: /Slette Olas lag/ }).getByRole("button", { name: "Slett gruppen" }).click();
  await expect.poll(async () => ((await (await ola.get("/api/workspaces")).json()) as any[]).some(w => w.id === olaGroup)).toBe(false);
  expect(await (await ola.get("/api/account/deletion")).json()).toEqual({ ownedGroups: [], active: 0 });
  for (const c of [owner.ctx, idaPage.ctx, olaPage.ctx]) await c.close();
  for (const c of [anna, ola, ida]) await c.dispose();
});
