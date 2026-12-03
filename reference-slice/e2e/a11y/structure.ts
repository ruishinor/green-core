// Layout and accessibility invariants (handbook Part 12, adapted from evidence/scripts/audit.cjs).
// These screen for regressions; a pass does not establish conformance.
import type { Page } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

export function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth, out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || el.closest(".maplibregl-canvas-container,.maplibregl-control-container,.visually-hidden")) continue;
      if ((r.right > vw + 1 || r.left < -1) && getComputedStyle(el).position !== "fixed") out.push(`${el.tagName}.${String(el.className).slice(0, 40)} right=${Math.round(r.right)}`);
    }
    return { vw, scrollWidth: document.documentElement.scrollWidth, offenders: out.slice(0, 10) };
  });
}
export function brokenAriaRefs(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls", "for", "aria-activedescendant"])
      for (const el of document.querySelectorAll(`[${attr}]`))
        for (const id of el.getAttribute(attr)!.split(/\s+/).filter(Boolean))
          if (!document.getElementById(id)) out.push(`${el.tagName} ${attr}=${id}`);
    return out;
  });
}
export function labelCollisions(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const label of document.querySelectorAll("label")) {
      const control = label.control || label.querySelector("input,select,textarea");
      const text = [...label.childNodes].find(n => n.nodeType === 3 && n.textContent!.trim());
      if (!control || !text) continue;
      const range = document.createRange(); range.selectNodeContents(text);
      const a = range.getBoundingClientRect(), b = control.getBoundingClientRect();
      // A visually hidden input (RAC Radio, Checkbox) cannot hide its label text.
      if (!a.width || b.width <= 2 || b.height <= 2) continue;
      const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)), iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      if (ix * iy > 4) out.push(`${text.textContent!.trim().slice(0, 30)} overlaps its control`);
    }
    return out;
  });
}
/** WCAG 2.5.3: a control's accessible name must contain its visible text. */
export function labelInNameViolations(page: Page) {
  return page.evaluate(() => {
    const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLocaleLowerCase();
    const visibleText = (el: Element): string => {
      let text = "";
      for (const node of el.childNodes) {
        if (node.nodeType === 3) text += node.textContent;
        else if (node instanceof Element && node.getAttribute("aria-hidden") !== "true" && !node.classList.contains("visually-hidden") && getComputedStyle(node).display !== "none") text += " " + visibleText(node);
      }
      return text;
    };
    const out: string[] = [];
    for (const el of document.querySelectorAll("button,a[href],[role=button],[role=menuitem],[role=tab],[role=menuitemradio],[role=radio]")) {
      const label = el.getAttribute("aria-label");
      if (!label || el.closest("[inert],[hidden]") || !(el as HTMLElement).getBoundingClientRect().width) continue;
      const visible = norm(visibleText(el));
      if (visible.length < 2 || /^[^\p{L}\p{N}]+$/u.test(visible)) continue; // icon glyphs only
      if (!norm(label).includes(visible)) out.push(`“${visible}” not in “${label}”`);
    }
    return out;
  });
}
/** Run axe-core (WCAG 2.0–2.2 A/AA rules) on the page; returns violation ids with counts. */
export async function axeViolations(page: Page) {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  return page.evaluate(async () => {
    const result = await (window as any).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return result.violations.map((v: any) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n: any) => n.target.join(" ")).join(" | ")}`);
  });
}
