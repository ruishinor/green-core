import { test, expect } from "@playwright/test";
import { axeViolations, horizontalOverflow } from "./a11y/structure";

// Synthetic catalogue only. The external viewer is never opened in CI.
test.use({ serviceWorkers: "block" });
test("photo project search is explicit, tied to the current map centre and keeps the public viewer on failure", async ({ page }) => {
  const calls: unknown[] = [];
  let available = true;
  await page.context().route("https://**/*", async route => {
    const request = route.request();
    expect(request.url()).toBe("https://backend-api.klienter-prod-k8s2.norgeibilder.no/projects");
    expect(request.method()).toBe("POST");
    calls.push(request.postDataJSON());
    const headers = { "Access-Control-Allow-Origin": "*" };
    if (!available) return route.fulfill({ status: 403, headers });
    await route.fulfill({ headers, json: { projects: [
      { projectId: 123, projectName: "Eldre bilde", metadata: { orthophotoType: 2, photoDate: "1941-04-02", pixelSize: 0.20 } },
      { projectId: 321, projectName: "Flere flygninger over det samme området", metadata: { orthophotoType: 1, photoDate: "2023-06-05", pixelSize: 0.08 } },
      { projectId: 320, projectName: "Lokal fotografering", metadata: { orthophotoType: 9, photoDate: "2023-05-12", pixelSize: 0.05 } },
      { projectId: 444, projectName: "Testmosaikk", metadata: { orthophotoType: 6, photoDate: "2025-01-15" } },
    ] } });
  });
  await page.setViewportSize({ width: 320, height: 768 });
  await page.goto("/");
  await page.waitForFunction(() => !!(window as any).__gc?.ready);
  const panel = page.locator(".ref-projects");
  const search = async () => {
    await page.getByRole("button", {name:"Kartlag",exact:true}).click();
    await panel.locator("summary").click();
    await panel.getByRole("button", {name:"Finn bilder her"}).click();
  };
  expect(calls).toHaveLength(0);
  await search();
  const links = panel.locator(".ref-choice a");
  await expect(links.first()).toHaveAttribute("href", /&id=321$/);
  await expect(links.last()).toHaveAttribute("href", /&id=123$/);
  await expect(panel).toContainText("Ortofoto · 05.06.2023 · 0,08 m/px");
  const shortcut=panel.getByRole("button",{name:/Bytt til/});
  await expect(shortcut).toHaveText("Bytt til 0,05 m/px · 12.05.2023");
  await shortcut.focus();
  await shortcut.press("Enter");
  await expect(shortcut).toBeFocused();
  await expect(links.first()).toHaveAttribute("href", /&id=320$/);
  await expect(panel.getByLabel("Velg prosjekt")).toHaveValue("320");
  await expect(links.last()).toHaveAttribute("href", /&id=123$/);
  await expect(shortcut).toHaveText("Bytt til 0,08 m/px · 05.06.2023");
  await shortcut.click();
  await expect(links.first()).toHaveAttribute("href", /&id=321$/);
  await panel.getByLabel("Sammenlign med").selectOption("444");
  await expect(panel).toContainText("Satellitt · 15.01.2025");
  expect(calls).toHaveLength(1);
  const overflow = await horizontalOverflow(page);
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.vw);
  expect(await axeViolations(page)).toEqual([]);

  await page.keyboard.press("Escape");
  available = false;
  await page.evaluate(() => { (window as any).__gc.core.map.jumpTo({ center: [29.75,70.07] }); });
  await search();
  await expect(panel.getByRole("status")).toContainText("Kunne ikke hente prosjektlisten");
  await expect(links).toHaveCount(0);
  await expect(panel.getByRole("link")).toHaveAttribute("href", /^https:\/\/www\.norgeibilder\.no\/\?wkid=25833&xmin=/);
  expect(calls[1]).toMatchObject({ geometry: { type: "Point", coordinates: [29.75,70.07] } });
});
