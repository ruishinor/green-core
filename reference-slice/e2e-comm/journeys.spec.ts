// Sender, recipient and excluded member in three separate browser sessions against the real API.
// Synthetic accounts only. Screenshots for review are written when GC_COMM_SHOTS is set.
import { test, expect, request as pwRequest, type Browser, type Page, type BrowserContext, type Locator } from "@playwright/test";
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

/** One person's own browser, with the project's device (phone or desktop, Chromium or WebKit) and a Norwegian device. */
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
  await page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
  await openPanel(page);
  const panel = dialog(page);
  await panel.getByLabel("E-post").fill(email);
  await panel.getByLabel("Passord").fill(PASSWORD);
  await panel.getByRole("button", { name: "Logg inn" }).click();
  await expect(panel.getByRole("button", { name: "Ny melding" })).toBeVisible();
  await expect(panel.locator(".comm-groupbar")).toBeVisible();
  return { ctx, page };
}
const dialog = (page: Page) => page.getByRole("dialog", { name: "Meldinger" });
async function openPanel(page: Page) {
  if (await dialog(page).count()) return;
  if (await settings(page).count()) { await page.keyboard.press("Escape"); await expect(settings(page)).toHaveCount(0); }
  await page.getByRole("button", { name: /^Meldinger/ }).click();
  await expect(dialog(page)).toBeVisible();
}
async function closePanel(page: Page) {
  for (let i = 0; i < 3 && await dialog(page).count(); i++) await dialog(page).getByRole("button", { name: "Lukk" }).first().click();
  await expect(dialog(page)).toHaveCount(0);
}
async function reopen(page: Page) {
  await closePanel(page);
  await openPanel(page);
}
/** The opened item of a kind: an expanded card if it is already shown, else the first row of that kind opened. */
async function item(panel: Locator, kind: string) {
  const card = panel.locator(`.comm-card[data-comm-kind=${kind}]`).first();
  if (!(await card.count())) await panel.locator(`.comm-row[data-comm-kind=${kind}]`).first().click();
  await expect(card).toBeVisible();
  return card;
}
const settings = (page: Page) => page.getByRole("dialog", { name: "Innstillinger" });
async function openSettings(page: Page) {
  await closePanel(page);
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

test("message, help, welfare check and agreed check-in between three people", async ({ browser }, info) => {
  const p = info.project.name;
  const mail = (n: string) => `${p}-${n}@example.test`;
  // Setup: Anna owns a group with Ada, Bo and Kim.
  const anna = await api("anna@example.test", "Anna");
  const ws = (await (await anna.post("/api/workspaces", { data: { name: "Turlag " + p, kind: "shared" } })).json()).id;
  for (const n of ["ada", "bo", "kim"]) expect((await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: mail(n), role: "member" } })).status()).toBe(201);
  for (const [n, name] of [["ada", "Ada"], ["bo", "Bo"], ["kim", "Kim"]]) await (await api(mail(n), name)).dispose();

  const ada = await person(browser, mail("ada"), p);
  const bo = await person(browser, mail("bo"), p);
  const kim = await person(browser, mail("kim"), p);
  const A = dialog(ada.page), B = dialog(bo.page), K = dialog(kim.page);
  await shot(ada.page, "01-panel", p);

  // 1. Important message to Bo only, with the audience spelled out before sending.
  await expect(A.locator(".comm-groupbar")).toContainText("Turlag " + p);
  await A.getByRole("button", { name: "Ny melding" }).click();
  await A.getByRole("button", { name: "Velg alle" }).click();
  await expect(A.locator(".comm-audience")).toHaveText("Synlig for Anna, Bo, Kim");
  await A.getByRole("button", { name: "Fjern alle" }).click();
  await expect(A.locator(".comm-audience")).toHaveCount(0);
  await A.getByRole("checkbox", { name: "Bo" }).check();
  await expect(A.locator(".comm-audience")).toHaveText("Synlig for Bo");
  await A.getByRole("textbox", { name: "Melding" }).fill("Møtes ved brua klokka seks");
  await A.getByRole("checkbox", { name: "Viktig", exact: true }).check();
  await shot(ada.page, "02-compose-message", p);
  await A.getByRole("button", { name: "Send", exact: true }).click();
  await expect(A.getByText("Til Bo")).toBeVisible();

  await expect(bo.page.getByRole("button", { name: "Meldinger, 1 venter" })).toBeVisible({ timeout: 20_000 });
  await expect(bo.page.locator(".comm-badge")).toHaveClass("comm-badge"); // needs attention: the ordinary colour, not red
  await reopen(bo.page);
  // Opening the panel does not count as seeing an important message.
  await bo.page.waitForTimeout(1500);
  await reopen(bo.page);
  await expect(B.locator(".comm-row[data-comm-kind=message]").first()).toHaveClass(/unseen/);
  await shot(bo.page, "03-recipient-overview", p);
  const msg = await item(B, "message");
  await expect(msg).toContainText("Møtes ved brua klokka seks");
  await expect(msg).toContainText("Viktig");
  await shot(bo.page, "03-recipient-important", p);
  await msg.getByRole("button", { name: "Sett" }).click();
  await expect(msg.getByRole("button", { name: "Sett" })).toHaveCount(0);

  await reopen(kim.page);
  await expect(K.getByText("Ingen meldinger.")).toBeVisible();
  await expect(K.getByText("Møtes ved brua")).toHaveCount(0);

  // 2. Help: Bo sees it first, offers, Ada chooses Bo, then marks it done.
  await reopen(ada.page);
  await A.getByRole("button", { name: "Be om hjelp" }).click();
  await A.getByRole("checkbox", { name: "Bo" }).check();
  await A.getByRole("textbox", { name: "Hva har skjedd? (valgfritt)" }).fill("Har vridd ankelen");
  await shot(ada.page, "04-compose-help", p);
  await A.locator("form").getByRole("button", { name: "Be om hjelp" }).click();
  await expect(A.getByText("Du ba om hjelp")).toBeVisible();

  await expect(bo.page.getByRole("button", { name: /^Meldinger, \d+ venter/ })).toBeVisible({ timeout: 20_000 });
  await reopen(bo.page);
  const help = B.locator(".comm-card[data-comm-kind=help]").first();
  await expect(B.locator(".comm-overview > *").first()).toHaveAttribute("data-comm-kind", "help");
  await expect(help).toContainText("Ada trenger hjelp");
  await shot(bo.page, "05-recipient-help", p);
  await help.getByRole("button", { name: "Sett", exact: true }).click();
  await expect(B.locator(".comm-row[data-comm-kind=help]").first()).toBeVisible();
  const seenHelp = await item(B, "help");
  await expect(seenHelp).toContainText("Du har sett den");
  await seenHelp.getByRole("button", { name: "Jeg kan hjelpe" }).click();
  await expect(seenHelp.getByText("Tilbud sendt")).toBeVisible();

  await reopen(ada.page);
  const mine = await item(A, "help");
  await expect(mine).toContainText("Kan hjelpe");
  await mine.getByRole("button", { name: "Velg" }).click();
  await expect(mine).toContainText("Bo hjelper");
  await shot(ada.page, "06-sender-help-agreed", p);
  await reopen(bo.page);
  await expect(await item(B, "help")).toContainText("Avtalt med deg");
  await mine.getByRole("button", { name: "Ferdig" }).click();
  await expect(A.locator("[data-comm-kind=help]").first()).toContainText("Løst");

  // 3. Welfare check: Bo is delayed; the check stays open.
  await reopen(ada.page);
  await A.getByRole("button", { name: "Be om innsjekk" }).click();
  await A.getByRole("checkbox", { name: "Bo" }).check();
  await A.getByRole("radio", { name: "Har du kommet fram?" }).check();
  await A.locator("form").getByRole("button", { name: "Send", exact: true }).click();
  await reopen(bo.page);
  const check = await item(B, "check");
  await expect(check).toContainText("Ada: Har du kommet fram?");
  await expect(check.getByRole("button")).toHaveText(["Jeg er framme", "Forsinket", "Kontakt meg", "Jeg trenger hjelp"]);
  await shot(bo.page, "07-recipient-check", p);
  await check.getByRole("button", { name: "Forsinket" }).click();
  await expect(check).toContainText("Du svarte: Jeg er forsinket");
  await reopen(ada.page);
  const sentCheck = await item(A, "check");
  await expect(sentCheck).toContainText("Jeg er forsinket");
  await expect(sentCheck).not.toContainText("Avsluttet");

  // 4. Agreed check-in: Ada arranges, Bo accepts being told, Ada checks in.
  await reopen(ada.page);
  await A.getByRole("button", { name: "Avtal innsjekk" }).click();
  await A.getByRole("checkbox", { name: "Bo" }).check();
  // The chosen time is spelled out in the app's own words under the native control, also when the
  // device language matches (the control's own format is not proof of what was picked).
  const when = A.locator("input[type=datetime-local]");
  const year = new Date().getFullYear() + 1;
  await when.fill(`${year}-03-05T18:30`);
  await expect(A.locator(".comm-when")).toHaveText(new RegExp(`^[A-ZÆØÅ][a-zæøå]+ 5\\. mars ${year}, 18[:.]30$`));
  await when.fill(new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 11) + "23:45");
  await expect(A.locator(".comm-when")).toHaveText(/^(I dag|I morgen), 23[:.]45$/);
  await expect(A.locator(".comm-consequence")).toContainText("Bo får beskjed hvis det ikke er svart innen");
  await shot(ada.page, "08-compose-plan", p);
  await A.locator("form").getByRole("button", { name: "Avtal" }).click();
  await expect(A.locator(".comm-section", { hasText: "Avtalte innsjekker" })).toBeVisible();
  const plan = await item(A, "plan");
  await expect(plan).toContainText("Framme innen");
  await expect(plan).toContainText("Bo (ikke svart på invitasjonen)");

  await reopen(bo.page);
  const invite = await item(B, "plan");
  await expect(invite).toContainText("Ada vil at du skal få beskjed");
  await invite.getByRole("button", { name: "Godta" }).click();
  await expect(B.locator("[data-comm-kind=plan]").first()).toContainText("Ada: Framme innen");

  await reopen(ada.page);
  const myPlan = await item(A, "plan");
  await shot(ada.page, "09-subject-plan", p);
  await myPlan.getByRole("button", { name: "Flere valg" }).click();
  await expect(ada.page.getByRole("menuitem", { name: "Flytt frist" })).toBeVisible();
  await ada.page.keyboard.press("Escape");
  await myPlan.getByRole("button", { name: "Jeg er framme" }).click();
  await expect(A.locator("[data-comm-kind=plan]").first()).toContainText("Fullført");
  await reopen(bo.page);
  const done = await item(B, "plan");
  await expect(done).toContainText("Fullført");
  await expect(done).toContainText("Jeg er framme");

  // Kim never saw any of it.
  await reopen(kim.page);
  await expect(K.locator(".comm-card, .comm-row")).toHaveCount(0);
  await reopen(ada.page); await reopen(bo.page);

  // Layout and naming in the open panel.
  for (const page of [ada.page, bo.page]) {
    const overflow = await horizontalOverflow(page);
    expect(overflow.scrollWidth, overflow.offenders.join("; ")).toBeLessThanOrEqual(overflow.vw);
    expect(await brokenAriaRefs(page)).toEqual([]);
    expect(await labelInNameViolations(page)).toEqual([]);
    expect(await axeViolations(page)).toEqual([]);
  }
  await shot(bo.page, "10-recipient-history", p);
  await shot(ada.page, "10-sender-history", p);
  for (const x of [ada, bo, kim]) await x.ctx.close();
  await anna.dispose();
});

test("a removed member loses the group's messages at the next refresh", async ({ browser }, info) => {
  const p = info.project.name;
  const mail = (n: string) => `${p}-rm-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const ws = (await (await anna.post("/api/workspaces", { data: { name: "Fjerning " + p, kind: "shared" } })).json()).id;
  for (const n of ["ada", "bo"]) await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: mail(n), role: "member" } });
  const adaApi = await api(mail("ada"), "Ada");
  await (await api(mail("bo"), "Bo")).dispose();
  const dir = await (await adaApi.get(`/api/workspaces/${ws}/comm/people`)).json();
  const boRef = dir.people.find((x: any) => x.name === "Bo");
  expect((await adaApi.post(`/api/workspaces/${ws}/comm/commands`, { data: { op: crypto.randomUUID(), record: crypto.randomUUID(), validUntil: Date.now() + 60_000, action: "message", to: [{ id: boRef.id, gen: boRef.gen }], text: "Hemmelig plan", important: false } })).ok()).toBe(true);
  const bo = await person(browser, mail("bo"), p);
  await reopen(bo.page);
  await expect(dialog(bo.page).getByText("Hemmelig plan")).toBeVisible();
  expect((await anna.delete(`/api/workspaces/${ws}/members/${boRef.id}`)).status()).toBe(204);
  await reopen(bo.page);
  await expect(dialog(bo.page).getByText("Hemmelig plan")).toHaveCount(0);
  await bo.ctx.close(); await adaApi.dispose(); await anna.dispose();
});

test("groups people join by choice, and what waits in another group", async ({ browser }, info) => {
  const p = info.project.name;
  const mail = (n: string) => `${p}-gr-${n}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const ws = (await (await anna.post("/api/workspaces", { data: { name: "Turlag " + p, kind: "shared" } })).json()).id;
  for (const n of ["ada", "bo"]) await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: mail(n), role: "member" } });
  for (const [n, name] of [["ada", "Ada"], ["bo", "Bo"]]) await (await api(mail(n), name)).dispose();
  const ada = await person(browser, mail("ada"), p);
  const bo = await person(browser, mail("bo"), p);
  const A = dialog(ada.page), B = dialog(bo.page);
  // One group: its name shows, no switcher.
  await expect(A.locator(".comm-groupbar")).toContainText("Turlag " + p);
  await expect(A.getByRole("combobox", { name: "Gruppe" })).toHaveCount(0);

  // Ada creates a second group in Settings and invites Bo, who already has an account.
  const S = await openSettings(ada.page);
  await expect(S.getByText("Bare deg")).toBeVisible();
  await S.getByRole("button", { name: "Opprett gruppe" }).click();
  await S.getByLabel("Navn på gruppen").fill("Hytta " + p);
  await S.getByRole("radio", { name: "Hjem" }).check();
  await shot(ada.page, "11-settings-create-group", p);
  await S.getByRole("button", { name: "Opprett", exact: true }).click();
  await shot(ada.page, "12-settings-groups", p);
  // Each group opens its own page; nothing else is expanded meanwhile.
  await S.getByRole("button", { name: new RegExp("^Hytta " + p) }).click();
  const page_ = S.locator(".settings-group-page");
  await expect(page_.getByRole("heading", { name: "Hytta " + p })).toBeVisible();
  await expect(page_.getByRole("listitem").filter({ hasText: "Ada" })).toHaveText(/^Ada\s*Eier$/);
  await expect(page_.getByLabel("Inviter med e-post")).toHaveCount(0);
  await page_.getByRole("button", { name: "Inviter", exact: true }).click();
  await page_.getByLabel("Inviter med e-post").fill(mail("bo"));
  await shot(ada.page, "12b-settings-group-page", p);
  await page_.getByRole("button", { name: "Inviter", exact: true }).click();
  await expect(page_.getByText(`${mail("bo")} er invitert.`)).toBeVisible();
  await page_.getByRole("button", { name: "Tilbake" }).click();
  await expect(S.getByRole("button", { name: new RegExp("^Hytta " + p) })).toBeFocused();

  // Bo is not in it until Bo accepts.
  const SB = await openSettings(bo.page);
  const inv = SB.locator(".settings-invite", { hasText: "Hytta " + p });
  await expect(inv).toContainText("Invitert av Ada");
  await shot(bo.page, "13-settings-invitation", p);
  await inv.getByRole("button", { name: "Godta" }).click();
  await expect(inv).toHaveCount(0);
  // The answered invitation's buttons are gone; focus moves to the group just joined, not to the page.
  await expect(SB.getByRole("button", { name: new RegExp("^Hytta " + p) })).toBeFocused();

  // Bo looks at Turlag, with the panel open, while Ada switches to the new group and writes to Bo there.
  await reopen(bo.page);
  await B.getByRole("combobox", { name: "Gruppe" }).selectOption({ label: "Turlag " + p });
  await reopen(ada.page);
  await A.getByRole("combobox", { name: "Gruppe" }).selectOption({ label: "Hytta " + p });
  await A.getByRole("button", { name: "Ny melding" }).click();
  await A.getByRole("checkbox", { name: "Bo" }).check();
  await expect(A.locator(".comm-audience")).toHaveText("Synlig for Bo");
  await A.getByRole("textbox", { name: "Melding" }).fill("Nøkkelen ligger under steinen");
  // Closing the panel keeps the draft; × asks before throwing it away.
  await ada.page.keyboard.press("Escape");
  await expect(A).toHaveCount(0);
  await openPanel(ada.page);
  await expect(A.getByRole("textbox", { name: "Melding" })).toHaveValue("Nøkkelen ligger under steinen");
  await A.getByRole("button", { name: "Lukk" }).first().click();
  const discard = ada.page.getByRole("alertdialog", { name: "Forkaste endringene?" });
  await expect(discard).toBeVisible();
  await shot(ada.page, "15-discard-draft", p);
  await discard.getByRole("button", { name: "Fortsett å redigere" }).click();
  await expect(A.getByRole("textbox", { name: "Melding" })).toHaveValue("Nøkkelen ligger under steinen");
  await A.getByRole("button", { name: "Send", exact: true }).click();
  await expect(A.locator(".comm-groupbar select")).toHaveValue(/.+/);
  await expect(A.getByText("Til Bo")).toBeVisible();

  // Bo, looking at Turlag, sees that something new is in Hytta, and goes there.
  const elsewhere = B.locator(".comm-elsewhere", { hasText: "Hytta " + p });
  // An ordinary message: counted on the envelope in the quiet colour, "1 ny melding" for the other group.
  await expect(elsewhere).toContainText("1 ny melding", { timeout: 20_000 });
  await expect(bo.page.getByRole("button", { name: "Meldinger, 1 venter" })).toBeVisible();
  await expect(bo.page.locator(".comm-badge")).toHaveClass(/quiet/);
  await shot(bo.page, "14-other-group-waiting", p);
  await elsewhere.click();
  await expect(B.getByRole("combobox", { name: "Gruppe" })).toHaveValue(/.+/);
  await expect(B.locator(".comm-section", { hasText: "Venter på deg" })).toContainText("Nøkkelen ligger under steinen");
  await expect(B.locator(".comm-elsewhere")).toHaveCount(0);
  // Shown in full for a second counts as seen: the envelope clears.
  await expect(bo.page.getByRole("button", { name: "Meldinger", exact: true })).toBeVisible({ timeout: 20_000 });

  // Bo leaves; the group and its messages go away for Bo.
  const SB2 = await openSettings(bo.page);
  await SB2.getByRole("button", { name: new RegExp("^Hytta " + p) }).click();
  await SB2.getByRole("button", { name: "Forlat gruppen" }).click();
  await expect(SB2.getByRole("button", { name: new RegExp("^Hytta " + p) })).toHaveCount(0);
  await expect(SB2.locator(".settings-group-row").first()).toBeFocused();
  await reopen(bo.page);
  await expect(B.getByRole("combobox", { name: "Gruppe" })).toHaveCount(0);
  await expect(B.getByText("Nøkkelen ligger under steinen")).toHaveCount(0);

  // Layout and naming with Settings open.
  for (const page of [ada.page, bo.page]) {
    await openSettings(page);
    const overflow = await horizontalOverflow(page);
    expect(overflow.scrollWidth, overflow.offenders.join("; ")).toBeLessThanOrEqual(overflow.vw);
    expect(await brokenAriaRefs(page)).toEqual([]);
    expect(await labelInNameViolations(page)).toEqual([]);
    expect(await axeViolations(page)).toEqual([]);
  }
  for (const x of [ada, bo]) await x.ctx.close();
  await anna.dispose();
});
