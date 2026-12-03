import { test, expect } from "@playwright/test";
import { boot, openView, planRegion, editor } from "./journeys/helpers.ts";
import { openMoreDetails } from "./editor-save";

// Handbook Part 2 (C-02): date and time fields stay native datetime-local so every browser
// offers its own calendar picker. This guards against a fallback to plain text or a hidden picker.
test("deadline, observed and valid-until fields are native date-time fields with a calendar picker", async ({ page }, info) => {
  await boot(page);
  await openView(page, "plan");
  await planRegion(page).getByRole("button", { name: "Legg til oppgave" }).click();
  const sheet = editor(page);
  await openMoreDetails(page);
  for (const label of ["Frist", "Observert", "Gyldig til"]) {
    const field = sheet.getByLabel(label, { exact: true });
    if (!(await field.count())) continue; // not every kind shows every time field
    await expect(field).toBeVisible();
    // A browser without support would report "text" and show no picker.
    expect(await field.evaluate(el => (el as HTMLInputElement).type)).toBe("datetime-local");
    expect(await field.evaluate(el => typeof (el as HTMLInputElement).showPicker)).toBe("function");
    if (info.project.name.includes("chromium")) {
      // The calendar button inside the field is shown, not hidden by styles.
      const indicator = await field.evaluate(el => {
        const s = getComputedStyle(el, "::-webkit-calendar-picker-indicator");
        return { display: s.display, visibility: s.visibility, opacity: s.opacity };
      });
      expect(indicator.display).not.toBe("none");
      expect(indicator.visibility).not.toBe("hidden");
      expect(indicator.opacity).not.toBe("0");
    }
  }
  await expect(sheet.getByLabel("Frist", { exact: true })).toHaveCount(1);
  if (info.project.name === "desktop-chromium") await sheet.getByLabel("Frist", { exact: true }).screenshot({ path: "e2e-artifacts/date-field-desktop.png" });
});
