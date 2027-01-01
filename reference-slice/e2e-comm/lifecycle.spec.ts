// Completing the group lifecycle (GC-ADR-005 A30–A32), with real accounts against the real API and database:
// the owner changes a member's role in Settings, a member copies a group's item to Mitt kart, and a member
// deletes their account. Synthetic accounts only. Screenshots for review are written when GC_COMM_SHOTS is set.
import { test, expect, request as pwRequest, type Browser, type Page } from "@playwright/test";
import { horizontalOverflow, brokenAriaRefs, labelInNameViolations, axeViolations } from "../e2e/a11y/structure.ts";

const BASE = "http://localhost:4173";
const PASSWORD = "correct horse battery";
const shots = process.env.GC_COMM_SHOTS;
const qualificationShots = process.env.GC_COMM_QUAL_SHOTS;
const PERSONAL = "00000000-0000-4000-8000-000000000001";

async function api(email: string, name: string) {
  const ctx = await pwRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  let r = await ctx.post("/api/auth/sign-in/email", { data: { email, password: PASSWORD } });
  if (!r.ok()) r = await ctx.post("/api/auth/sign-up/email", { data: { email, password: PASSWORD, name } });
  expect(r.ok(), await r.text()).toBe(true);
  return ctx;
}
const ready = (page: Page) => page.waitForFunction(() => !!(window as any).__gcWorkspace?.db);
async function person(browser: Browser, email: string, project: string, serviceWorkers: "allow" | "block" = "allow") {
  const use = test.info().project.use, phone = project.startsWith("mobile");
  const ctx = await browser.newContext({ userAgent: use.userAgent, isMobile: use.isMobile, hasTouch: use.hasTouch, deviceScaleFactor: 1,
    viewport: project === "mobile-chromium" ? { width: 390, height: 844 } : phone ? use.viewport : { width: 1280, height: 800 },
    locale: "nb-NO", timezoneId: "Europe/Oslo", serviceWorkers });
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
async function shot(page: Page, name: string, project: string, target?: import("@playwright/test").Locator) {
  if (!shots) return;
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    if (target) { await target.scrollIntoViewIfNeeded(); await expect(target).toBeInViewport(); }
    await page.screenshot({ path: `${shots}/${project}-${name}-${theme}.png` });
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
}
// GC-UX-05: computed foreground against the actual nearest opaque surface.
function deletionLinkRatio(link: import("@playwright/test").Locator) {
  return link.evaluate(el => {
    const rgb = (v: string) => (v.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (c: number[]) => c.slice(0, 3).map(x => x / 255)
      .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
      .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
    const fg = luminance(rgb(getComputedStyle(el).color));
    for (let p: Element | null = el; p; p = p.parentElement) {
      const c = rgb(getComputedStyle(p).backgroundColor);
      if (c.length === 3 || c[3] === 1) {
        const bg = luminance(c);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      }
      if (c.length === 4 && c[3] !== 0) throw Error("Unexpected translucent link surface");
    }
    throw Error("No opaque link surface");
  });
}
async function checkDeletionLink(page: Page, link: import("@playwright/test").Locator) {
  const original = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  const contrast = () => deletionLinkRatio(link);
  try {
    for (const theme of ["light", "dark"]) {
      await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
      await link.scrollIntoViewIfNeeded();
      expect(await contrast(), theme + " deletion link").toBeGreaterThanOrEqual(4.5);
      if (!test.info().project.name.startsWith("mobile")) {
        await link.hover();
        expect(await contrast(), theme + " hovered deletion link").toBeGreaterThanOrEqual(4.5);
      }
      await page.keyboard.press("Tab");
      await link.focus();
      await expect(link).toBeFocused();
      expect(await contrast(), theme + " focused deletion link").toBeGreaterThanOrEqual(4.5);
    }
  } finally {
    await page.evaluate(t => { if (t === null) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t); }, original);
  }
}

// GC-UX-02/05 and GC-QUAL-01: qualify the rendered current lifecycle surfaces,
// including scrollable confirmations. A trial click checks reachability without
// triggering consent, withdrawal, deletion, or role changes. Screenshots use
// synthetic accounts and the ordinary fixture, never a staged regional map.
type QualTarget = { locator: import("@playwright/test").Locator; label: string; action?: boolean; link?: boolean; capture?: boolean };
async function qualifySurface(page: Page, project: string, name: string, scope: import("@playwright/test").Locator, targets: QualTarget[]) {
  const viewport = page.viewportSize()!;
  const original = await page.evaluate(() => ({ theme: document.documentElement.getAttribute("data-theme"), font: document.documentElement.style.fontSize }));
  const modes = project.startsWith("mobile") ? [{ width: 390, large: false }, { width: 320, large: false }, { width: 320, large: true }] : [{ width: viewport.width, large: false }];
  try {
    for (const mode of modes) {
      await page.setViewportSize({ width: mode.width, height: viewport.height });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(({ theme, large }) => { document.documentElement.setAttribute("data-theme", theme); document.documentElement.style.fontSize = large ? "200%" : ""; }, { theme, large: mode.large });
        await expect(scope).toBeVisible();
        await expect.poll(async () => { const o = await horizontalOverflow(page); return o.scrollWidth <= o.vw ? [] : [`${o.scrollWidth} > ${o.vw}`, ...o.offenders]; }, name + " page reflow " + mode.width + (mode.large ? " enlarged" : "") + " " + theme).toEqual([]);
        await expect.poll(() => scope.evaluate(el => el.scrollWidth - el.clientWidth), name + " surface reflow").toBeLessThanOrEqual(1);
        for (const t of targets) {
          await t.locator.scrollIntoViewIfNeeded();
          await expect(t.locator).toBeInViewport({ ratio: t.action ? 0.9 : 0 });
          if (t.link) expect(await deletionLinkRatio(t.locator), name + " " + theme + " text contrast").toBeGreaterThanOrEqual(4.5);
          if (t.action) {
            await expect(t.locator).toBeEnabled();
            await t.locator.click({ trial: true });
            await page.keyboard.press("Tab");
            await t.locator.focus();
            await expect(t.locator).toBeFocused();
            if (t.link) {
              expect(await deletionLinkRatio(t.locator), name + " " + theme + " focused text contrast").toBeGreaterThanOrEqual(4.5);
              await expect.poll(() => t.locator.evaluate(el => {
                const s = getComputedStyle(el); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
              }), name + " keyboard focus indicator").toBe(true);
            }
          }
          if (qualificationShots && t.capture && project !== "mobile-webkit" && (mode.width !== 320 || mode.large)) {
            // Center the requested target below the sticky heading before capture.
            await t.locator.evaluate(el => el.scrollIntoView({ block: "center", inline: "nearest" }));
            await expect.poll(() => t.locator.evaluate(el => {
              const rect = el.getBoundingClientRect();
              const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
              return hit !== null && (hit === el || el.contains(hit));
            }), name + " " + t.label + " unobscured capture").toBe(true);
            await page.screenshot({ path: qualificationShots + "/" + project + "-" + name + "-" + t.label + "-" + mode.width + (mode.large ? "-large" : "") + "-" + theme + ".png" });
          }
        }
      }
    }
  } finally {
    await page.evaluate(({ theme, font }) => { if (theme === null) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", theme); document.documentElement.style.fontSize = font; }, original);
    await page.setViewportSize(viewport);
  }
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
  await shot(owner.page, "30-settings-role", p, role);
  await qualifySurface(owner.page, p, "member-role", S, [{ locator: role, label: "role", action: true, capture: true }]);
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
  await expect(idaPage.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: "Kopier til Mitt kart" })).toHaveText("");
  await expect(idaPage.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: "Kopier til Mitt kart" })).toHaveAttribute("data-icon-action", "copy");
  await idaPage.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: "Kopier til Mitt kart" }).click();
  const C = idaPage.page.getByRole("dialog", { name: "Kopier til Mitt kart" });
  await C.getByRole("checkbox", { name: /Samlingssted/ }).check();
  await expect(C).toContainText("1 element kopieres til Mitt kart");
  await checkLayout(idaPage.page);
  await shot(idaPage.page, "31-copy-to-my-map", p);
  await expect(C.getByRole("button", { name: "Kopier", exact: true })).toHaveText("");
  await expect(C.getByRole("button", { name: "Kopier", exact: true })).toHaveAttribute("data-icon-action", "copy");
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
  await expect(confirm).toContainText("Det du har delt, blir i gruppene. Mitt kart beholdes.");
  // What is not deleted is one tap away, not in the way.
  const more = confirm.getByRole("button", { name: "Hva blir ikke slettet?" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await shot(idaPage.page, "32-delete-account-clean", p, confirm.getByLabel("Passord"));
  await qualifySurface(idaPage.page, p, "ordinary-delete", confirm, [
    { locator: more, label: "disclosure-link", action: true, link: true, capture: true },
    { locator: confirm.getByLabel("Passord"), label: "password", action: true },
    { locator: confirm.getByRole("button", { name: "Slett konto", exact: true }), label: "final", capture: true },
    { locator: confirm.getByRole("button", { name: "Avbryt" }), label: "cancel", action: true },
  ]);
  await expect(confirm.getByRole("button", { name: "Slett konto", exact: true })).toBeDisabled();
  await confirm.getByRole("button", { name: "Avbryt" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(S2.getByRole("button", { name: "Slett konto" })).toBeVisible();
  await S2.getByRole("button", { name: "Slett konto" }).click();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await checkDeletionLink(idaPage.page, more);
  await more.click();
  await expect(confirm).toContainText("Mitt kart på enhetene dine, filer du har lastet ned, og enheter som er uten nett.");
  await qualifySurface(idaPage.page, p, "expanded-deletion", confirm, [{ locator: confirm.getByLabel("Passord"), label: "password", action: true }, { locator: confirm.getByRole("button", { name: "Avbryt" }), label: "cancel", action: true }]);
  // A short confirmation: question, lines and answers centred; the password field keeps its start alignment.
  expect(await confirm.evaluate(d => [getComputedStyle(d.querySelector("h4")!).textAlign, getComputedStyle(d.querySelector(".gc-confirm-lines")!).textAlign,
    getComputedStyle(d.querySelector("label")!).textAlign])).toEqual(["center", "center", "start"]);
  await centred(confirm, "Avbryt", "Slett konto");
  await confirm.getByLabel("Passord").fill("not the password");
  await confirm.getByRole("button", { name: "Slett konto" }).click();
  await expect(confirm.getByRole("alert")).toContainText("Feil passord.");
  await checkLayout(idaPage.page);
  await shot(idaPage.page, "32-delete-account", p);
  await qualifySurface(idaPage.page, p, "incorrect-password", confirm, [{ locator: confirm.getByLabel("Passord"), label: "password", action: true }, { locator: confirm.getByRole("button", { name: "Slett konto", exact: true }), label: "final", action: true }]);
  await confirm.getByLabel("Passord").fill(PASSWORD);
  await confirm.getByRole("button", { name: "Slett konto" }).click();
  await expect(confirm).toHaveCount(0);
  await expect((await ida.get("/api/workspaces")).status()).toBe(401);
  await expect(settings(idaPage.page).getByRole("button", { name: "Logg inn" })).toBeVisible();
  expect(await idaPage.page.evaluate(() => localStorage.getItem("gc-group-access-v1"))).toBeNull();
  expect(await idaPage.page.evaluate(async () => (await indexedDB.databases()).filter(d => d.name?.startsWith("green-core-account-v1:")).length)).toBe(0);
  await idaPage.page.reload(); await ready(idaPage.page);
  expect(await idaPage.page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).some((i: any) => i.title === "Samlingssted"))).toBe(true);
  // The copy says where it came from, privately and in its own line: not in the note, no group id (A35).
  await idaPage.page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  await idaPage.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Samlingssted/ }).click();
  const card = idaPage.page.getByRole("region", { name: "Valgt element" });
  await expect(card.locator(".copied-from")).toHaveText(new RegExp(`^Kopiert fra ${name} · \\d{1,2}\\. [a-zæøå]+\\.? \\d{4}`));
  await expect(card.getByLabel("Notat")).toHaveValue("Ved skolen");
  await checkLayout(idaPage.page);
  await card.locator(".copied-from").scrollIntoViewIfNeeded();
  await shot(idaPage.page, "31b-copy-origin", p);
  // The group keeps its item; Ida is no longer listed.
  const people = (await (await anna.get(`/api/workspaces/${ws}/people`)).json()).people as any[];
  expect(people.map(x => x.name)).not.toContain("Ida");
  // 4. Ola owns a group of his own: deleting the account is refused until he deletes that group himself.
  const olaGroup = (await (await ola.post("/api/workspaces", { data: { name: "Olas lag", kind: "shared" } })).json()).id as string;
  const olaPage = await person(browser, mail("ola"), p);
  const S3 = await openSettings(olaPage.page);
  await S3.getByRole("button", { name: "Slett konto" }).click();
  const blocked = olaPage.page.getByRole("alertdialog", { name: "Slette kontoen?" });
  await expect(blocked.getByRole("button", { name: "Du eier Olas lag" })).toBeVisible();
  await expect(blocked.getByRole("alert")).toContainText("Gi gruppen til en koordinator, eller slett den, før du sletter kontoen.");
  await expect(blocked.getByLabel("Passord")).toHaveCount(0);
  await qualifySurface(olaPage.page, p, "owned-blocker", blocked, [{ locator: blocked.getByRole("button", { name: "Du eier Olas lag" }), label: "owned", action: true }]);
  // The group row opens that group's own page, where it can be handed over or deleted.
  await blocked.getByRole("button", { name: "Du eier Olas lag" }).click();
  await expect(blocked).toHaveCount(0);
  await S3.getByRole("button", { name: "Slett gruppen" }).click();
  await olaPage.page.getByRole("alertdialog", { name: /Slette Olas lag/ }).getByRole("button", { name: "Slett gruppen" }).click();
  await expect.poll(async () => ((await (await ola.get("/api/workspaces")).json()) as any[]).some(w => w.id === olaGroup)).toBe(false);
  expect(await (await ola.get("/api/account/deletion")).json()).toEqual({ ownedGroups: [], active: 0, arrangements: [], reviewed: expect.any(String) });
  for (const c of [owner.ctx, idaPage.ctx, olaPage.ctx]) await c.close();
  for (const c of [anna, ola, ida]) await c.dispose();
});

const comm = (page: Page) => page.getByRole("dialog", { name: "Meldinger" });
/** Narrow (320 CSS px) and then enlarged text (root font size 200%, as a larger default text size does):
 * nothing scrolls sideways, and no person's name is broken over two lines unless it is longer than the
 * whole row. Settings is opened again at each size (`reopen`), as a person would. Captured for review. */
async function stress(page: Page, name: string, project: string, reopen: () => Promise<void>, show?: () => import("@playwright/test").Locator) {
  const size = page.viewportSize()!;
  const again = async () => { await page.keyboard.press("Escape"); await expect(settings(page)).toHaveCount(0); await reopen(); };
  await page.setViewportSize({ width: 320, height: size.height });
  await again();
  for (const large of [false, true]) {
    await page.evaluate(l => { document.documentElement.style.fontSize = l ? "200%" : ""; }, large);
    await page.waitForTimeout(200);
    const overflow = await horizontalOverflow(page);
    expect(overflow.scrollWidth, overflow.offenders.join("; ")).toBeLessThanOrEqual(overflow.vw);
    const panel = await settings(page).evaluate(el => el.scrollWidth - el.clientWidth);
    expect(panel, "Settings scrolls sideways").toBeLessThanOrEqual(0);
    const split = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".settings-member-name")].filter(el => {
      const r = document.createRange(); r.selectNodeContents(el);
      const lines = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size;
      const probe = el.cloneNode(true) as HTMLElement;
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;min-inline-size:0;max-inline-size:none;inline-size:max-content";
      el.parentElement!.append(probe); const fits = probe.getBoundingClientRect().width <= el.parentElement!.clientWidth; probe.remove();
      return lines > 1 && fits;
    }).map(el => el.textContent));
    expect(split, "names broken over two lines").toEqual([]);
    if (show) { await show().scrollIntoViewIfNeeded(); await expect(show()).toBeInViewport(); }
    if (shots) await page.screenshot({ path: `${shots}/${project}-${name}-320${large ? "-large-text" : ""}-light.png` });
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.setViewportSize(size);
  await again();
}
/** The answers of a confirmation sit centred on its last row (UI contract, compact composition): one row
 * centred as a whole, or, where they wrap, each line centred. */
async function centred(container: import("@playwright/test").Locator, ...names: string[]) {
  const box = (await container.boundingBox())!, mid = box.x + box.width / 2;
  const boxes = await Promise.all(names.map(async n => (await container.getByRole("button", { name: n, exact: true }).boundingBox())!));
  const rows = new Map<number, { x0: number; x1: number }>();
  for (const b of boxes) { const k = Math.round(b.y); const r = rows.get(k); rows.set(k, r ? { x0: Math.min(r.x0, b.x), x1: Math.max(r.x1, b.x + b.width) } : { x0: b.x, x1: b.x + b.width }); }
  for (const r of rows.values()) expect(Math.abs((r.x0 + r.x1) / 2 - mid)).toBeLessThan(4);
  // One row whenever they fit: a wrap is only allowed when the answers side by side are wider than the
  // row (narrow screens, enlarged text, or a wider fallback font such as on the Linux CI runners).
  if (rows.size > 1) {
    const row = await container.getByRole("button", { name: names[0], exact: true }).evaluate(b => {
      const c = b.parentElement!, cs = getComputedStyle(c);
      return { inner: c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gap: parseFloat(cs.columnGap) || 0 };
    });
    const side = boxes.reduce((w, b) => w + b.width, 0) + row.gap * (boxes.length - 1);
    expect(side, "answers wrap although they fit on one row").toBeGreaterThan(row.inner - 1);
  }
  return rows.size;
}
const bar = (page: Page) => page.locator(".workspace-bar");
async function people(ctx: Awaited<ReturnType<typeof api>>, ws: string) {
  const d = await (await ctx.get(`/api/workspaces/${ws}/comm/people`)).json();
  return Object.fromEntries([...d.people, d.self].map((x: any) => [x.name ?? "self", { id: x.id, gen: x.gen }]));
}

test("hand a group over, end open help before deleting, and another device is refused afterwards", async ({ browser }, info) => {
  test.setTimeout(240_000);
  const p = info.project.name, mail = (n: string) => `${p}-lc2-${n}-${Date.now()}@example.test`;
  const anna = await api("anna@example.test", "Anna");
  const name = "Polaris " + p.split("-")[0];
  const ws = (await (await anna.post("/api/workspaces", { data: { name, kind: "shared" } })).json()).id as string;
  const evaMail = mail("eva"), kariMail = mail("kari");
  expect((await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: evaMail, role: "coordinator" } })).status()).toBe(201);
  expect((await anna.post(`/api/workspaces/${ws}/invitations`, { data: { email: kariMail, role: "member" } })).status()).toBe(201);
  // A long name: it moves its role and actions to the next line rather than breaking.
  const KARI = "Kari Margrethe Nordmann-Haugland";
  const eva = await api(evaMail, "Eva"), kari = await api(kariMail, KARI);
  const generation = ((await (await anna.get("/api/workspaces")).json()) as any[]).find(w => w.id === ws).generation;
  const place = { type: "create", opId: crypto.randomUUID(), itemId: crypto.randomUUID(), clientTime: new Date().toISOString(),
    fields: { kind: "point", geometry: { type: "Point", coordinates: [11.05, 59.95] }, title: "Vannpost", note: "",
      style: { fill: "#1971c2", fillOpacity: 0.3, stroke: "#1971c2", strokeWidth: 2 }, verification: "unverified", sourceType: "own_observation",
      workStatus: "none", observedAt: null, validUntil: null } };
  expect((await anna.post(`/api/workspaces/${ws}/push`, { data: { ops: [place] }, headers: { "x-gc-member-generation": generation } })).ok()).toBe(true);

  // 1. Anna offers the group to Eva, a coordinator, from the group's page: name, role and Fjern together.
  const owner = await person(browser, "anna@example.test", p);
  const S = await openSettings(owner.page);
  await S.locator(`[data-group-row="${ws}"]`).click();
  const evaRole = S.getByRole("combobox", { name: "Rolle for Eva" });
  await expect(evaRole).toHaveValue("coordinator");
  const [nameBox, roleBox, removeBox] = await Promise.all([S.getByText("Eva", { exact: true }).boundingBox(), evaRole.boundingBox(), S.getByRole("button", { name: "Fjern Eva" }).boundingBox()]);
  // Grouped locally: the role follows the name and Fjern follows the role, on one line where they fit.
  if (p.startsWith("desktop")) {
    expect(Math.abs(nameBox!.y + nameBox!.height / 2 - (roleBox!.y + roleBox!.height / 2))).toBeLessThan(6);
    expect(removeBox!.x - (roleBox!.x + roleBox!.width)).toBeLessThan(24);
    expect(roleBox!.x - (nameBox!.x + nameBox!.width)).toBeLessThan(160);
  }
  await stress(owner.page, "33a-member-rows", p, async () => { await openSettings(owner.page); await S.locator(`[data-group-row="${ws}"]`).click(); }, () => S.getByRole("button", { name: "Fjern Eva" }));
  await evaRole.selectOption("owner");
  const offer = owner.page.getByRole("alertdialog", { name: `Gi ${name} til Eva?` });
  for (const l of ["Eva må godta først.", "Da blir du koordinator."]) await expect(offer.getByText(l, { exact: true })).toBeVisible();
  expect(await offer.evaluate(d => getComputedStyle(d.querySelector("h2")!).textAlign)).toBe("center");
  await centred(offer, "Avbryt", "Gi videre");
  await checkLayout(owner.page);
  await shot(owner.page, "33-handover-offer", p);
  await offer.getByRole("button", { name: "Gi videre" }).click();
  await expect(S.getByText("Venter på at Eva godtar å bli eier.")).toBeVisible();
  expect(await roleOf(anna, ws)).toBe("owner");
  await shot(owner.page, "34-handover-waiting", p, S.getByRole("button", { name: "Trekk tilbake" }));
  await qualifySurface(owner.page, p, "waiting-offer", S, [{ locator: S.getByRole("button", { name: "Trekk tilbake" }), label: "withdraw", action: true, capture: true }]);
  // Current withdrawal uses the displayed offer identity, and lets the owner offer again.
  await S.getByRole("button", { name: "Trekk tilbake" }).click();
  await expect(S.getByText("Venter på at Eva godtar å bli eier.")).toHaveCount(0);
  expect(((await (await eva.get("/api/ownership")).json()) as any[]).some(o => o.workspace.id === ws)).toBe(false);
  await evaRole.selectOption("owner");
  await offer.getByRole("button", { name: "Gi videre" }).click();
  await expect(S.getByText("Venter på at Eva godtar å bli eier.")).toBeVisible();

  // 2. Eva accepts in Settings → Grupper; she owns the group, Anna is a coordinator, at once.
  const a = await person(browser, evaMail, p);
  const SE = await openSettings(a.page);
  const received = SE.locator(`[data-ownership-offer="${ws}"]`);
  await expect(received).toContainText("Anna vil gi deg gruppen");
  await checkLayout(a.page);
  await shot(a.page, "35-handover-received", p);
  await stress(a.page, "35-handover-received", p, async () => { await openSettings(a.page); }, () => received.getByRole("button", { name: "Godta" }));
  await received.getByRole("button", { name: "Godta" }).click();
  await expect(SE.locator(`[data-group-row="${ws}"]`)).toContainText("eier");
  expect(await roleOf(eva, ws)).toBe("owner");
  expect(await roleOf(anna, ws)).toBe("coordinator");

  // 3. Eva asks Kari for help. A second device of Eva's has the group's map open and edits it offline.
  const dir = await people(eva, ws);
  const help = crypto.randomUUID();
  const sent = await eva.post(`/api/workspaces/${ws}/comm/commands`, { data: { op: crypto.randomUUID(), validUntil: Date.now() + 300_000, record: help,
    action: "help", to: [dir[KARI]], text: "", location: null, context: null } });
  expect((await sent.json()).status).toBe("accepted");
  // Its requests are routed below to stand for "no connection"; the app's worker must not answer them first.
  // sw-route-safe: this context is created with serviceWorkers "block" (person's last argument).
  const b = await person(browser, evaMail, p, "block");
  await b.page.evaluate(async () => {
    const db = (window as any).__gcWorkspace.db, now = new Date().toISOString();
    await db.items.add({ kind: "note", geometry: null, title: "Mitt eget notat", note: "", style: { fill: "#1971c2", fillOpacity: 0.3, stroke: "#1971c2", strokeWidth: 2 },
      verification: "unverified", sourceType: "own_observation", workStatus: "none", observedAt: null, validUntil: null, id: crypto.randomUUID(),
      workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false, createdBy: "local-user", createdAt: now, updatedBy: "local-user", updatedAt: now, syncState: "pending" });
  });
  await b.page.goto(`/?gc-group=${ws}`); await ready(b.page);
  await expect(bar(b.page)).toHaveAttribute("data-workspace", "group");
  expect(await b.page.evaluate(() => localStorage.getItem("gc-group-access-v1"))).toContain(ws);
  await b.ctx.setOffline(true);
  await b.page.getByRole("navigation", { name: "Visninger i arbeidsområdet" }).getByRole("tab", { name: "Liste", exact: true }).click();
  await b.page.getByRole("region", { name: "Liste" }).getByRole("button", { name: /Vannpost/ }).click();
  const ed = b.page.getByRole("region", { name: "Valgt element" });
  await ed.getByLabel("Tittel").fill("Endret på den andre enheten");
  await ed.getByRole("button", { name: "Lagre", exact: true }).click();
  await expect(ed).toHaveCount(0);

  // 4. Deleting the account: Eva owns the group, and her help request is open. Both are listed.
  await SE.getByRole("button", { name: "Slett konto" }).click();
  const del = a.page.getByRole("alertdialog", { name: "Slette kontoen?" });
  await expect(del.getByRole("button", { name: `Du eier ${name}` })).toBeVisible();
  await expect(del.getByRole("button", { name: new RegExp(`1 aktiv forespørsel om hjelp ${name}`) })).toBeVisible();
  await expect(del.getByLabel("Passord")).toHaveCount(0);
  // She hands the group back to Anna, who accepts.
  await del.getByRole("button", { name: `Du eier ${name}` }).click();
  await SE.getByRole("combobox", { name: "Rolle for Anna" }).selectOption("owner");
  await a.page.getByRole("alertdialog", { name: `Gi ${name} til Anna?` }).getByRole("button", { name: "Gi videre" }).click();
  await expect(SE.getByText("Venter på at Anna godtar å bli eier.")).toBeVisible();
  const shown = ((await (await anna.get("/api/ownership")).json()) as any[]).find(o => o.workspace.id === ws);
  expect((await anna.post(`/api/ownership/${ws}/accept`, { data: { offer: shown.id } })).ok()).toBe(true);
  expect(await roleOf(anna, ws)).toBe("owner");
  await SE.getByRole("button", { name: "Tilbake", exact: true }).click();
  await SE.getByRole("button", { name: "Slett konto" }).click();
  // Only the help request is left: one row for its group, the actions centred on the last row.
  await expect(del.getByRole("button", { name: `Du eier ${name}` })).toHaveCount(0);
  const row = del.getByRole("button", { name: new RegExp(`1 aktiv forespørsel om hjelp ${name}`) });
  await expect(row).toBeVisible();
  await expect(del).toContainText("Avslutt avtalene før du sletter kontoen.");
  await centred(del, "Avbryt", "Se aktive avtaler");
  await checkLayout(a.page);
  await checkDeletionLink(a.page, del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }));
  await shot(a.page, "36-delete-arrangements", p, del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }));
  await qualifySurface(a.page, p, "arrangements-blocker", del, [{ locator: del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }), label: "termination-link", action: true, link: true, capture: true }, { locator: del.getByRole("button", { name: "Se aktive avtaler" }), label: "inspect", action: true }]);
  await stress(a.page, "36-delete-arrangements", p, async () => { await openSettings(a.page); await SE.getByRole("button", { name: "Slett konto" }).click(); }, () => SE.getByRole("button", { name: "Se aktive avtaler" }));
  // The row opens the request in Meldinger, in its own group.
  await row.click();
  await expect(comm(a.page)).toBeVisible();
  await expect(comm(a.page)).toContainText("Du ba om hjelp");
  await a.page.keyboard.press("Escape");
  await a.page.keyboard.press("Escape");
  await expect(comm(a.page)).toHaveCount(0);
  // Ending it together with the account: said plainly, password first.
  const S4 = await openSettings(a.page);
  await S4.getByRole("button", { name: "Slett konto" }).click();
  await del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }).click();
  await expect(del.getByRole("alert")).toContainText("De andre får beskjed, men kanskje ikke med en gang.");
  await del.getByLabel("Passord").fill(PASSWORD);
  await checkLayout(a.page);
  await shot(a.page, "37-delete-end-all", p, del.getByRole("button", { name: "Avslutt og slett konto" }));
  await qualifySurface(a.page, p, "terminate-and-delete", del, [{ locator: del.getByRole("button", { name: "Avslutt og slett konto" }), label: "final", action: true, capture: true }, { locator: del.getByRole("button", { name: "Avbryt" }), label: "cancel", action: true }]);
  // GC-PROD-09: a new request made after the list was shown (here from Eva's other session) is not ended on
  // the earlier yes. The list comes back with it, nothing has ended, and it takes a new choice.
  const later = crypto.randomUUID();
  expect((await (await eva.post(`/api/workspaces/${ws}/comm/commands`, { data: { op: crypto.randomUUID(), validUntil: Date.now() + 300_000, record: later,
    action: "help", to: [dir[KARI]], text: "", location: null, context: null } })).json()).status).toBe("accepted");
  await del.getByRole("button", { name: "Avslutt og slett konto" }).click();
  await expect(del.getByRole("alert").first()).toHaveText("Avtalene er endret siden du så dem. Se over før du sletter.");
  await expect(del.getByRole("button", { name: new RegExp(`2 aktive forespørsler om hjelp ${name}`) })).toBeVisible();
  expect(((await (await kari.get(`/api/workspaces/${ws}/comm`)).json()).active as any[]).filter((r: any) => [help, later].includes(r.id))).toHaveLength(2);
  await checkLayout(a.page);
  await shot(a.page, "37a-delete-changed", p, del.getByRole("alert").first());
  await qualifySurface(a.page, p, "changed-arrangements", del, [{ locator: del.getByRole("alert").first(), label: "notice", capture: true }, { locator: del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }), label: "renew-consent", action: true, link: true }]);
  await del.getByRole("button", { name: "Avslutt dem sammen med kontoen" }).click();
  await del.getByLabel("Passord").fill(PASSWORD);
  await del.getByRole("button", { name: "Avslutt og slett konto" }).click();
  await expect(del).toHaveCount(0);
  expect((await eva.get("/api/workspaces")).status()).toBe(401);
  // Kari's view: the request ended because the account was deleted, never as resolved.
  const inbox = await (await kari.get(`/api/workspaces/${ws}/comm`)).json();
  for (const id of [help, later]) expect([...inbox.active, ...inbox.history].find((r: any) => r.id === id)).toMatchObject({ outcome: "account_deleted" });
  expect(await roleOf(anna, ws)).toBe("owner");

  // 5. GC-PROD-07: the other device comes back online. Its session is refused, its offline change is not
  // applied, the group's map closes and is not reopened from what the browser remembered; Mitt kart stays.
  await b.ctx.setOffline(false);
  await expect.poll(async () => { await bar(b.page).locator(".workspace-sync").click({ timeout: 2000 }).catch(() => undefined); return b.page.getByText("Dette kartet er ikke tilgjengelig.").count(); }, { timeout: 45_000 }).toBeGreaterThan(0);
  await shot(b.page, "38-other-device-after-deletion", p);
  expect((await b.page.request.get("/api/workspaces")).status()).toBe(401);
  const items = ((await (await anna.get(`/api/workspaces/${ws}/pull?since=0`, { headers: { "x-gc-member-generation": ((await (await anna.get("/api/workspaces")).json()) as any[]).find(w => w.id === ws).generation } })).json()).items as any[]);
  expect(items.map(i => i.title)).toContain("Vannpost");
  expect(items.map(i => i.title)).not.toContain("Endret på den andre enheten");
  await ready(b.page);
  await expect.poll(() => b.page.evaluate(() => localStorage.getItem("gc-group-access-v1"))).toBeNull();
  // Without a connection, the group's map does not open from memory.
  await b.page.route("**/api/**", route => route.abort("internetdisconnected"));
  await b.page.goto(`/?gc-group=${ws}`);
  await expect(b.page.getByText("Dette kartet er ikke tilgjengelig.")).toBeVisible();
  await b.page.unroute("**/api/**");
  await b.page.goto("/"); await ready(b.page);
  expect(await b.page.evaluate(async () => (await (window as any).__gcWorkspace.db.items.toArray()).some((i: any) => i.title === "Mitt eget notat"))).toBe(true);
  for (const c of [owner.ctx, a.ctx, b.ctx]) await c.close();
  for (const c of [anna, eva, kari]) await c.dispose();
});
